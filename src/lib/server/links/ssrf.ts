// Server-side fetch with SSRF protection (OWASP SSRF Prevention Cheat Sheet):
// only http/https, DNS resolved and private/loopback/link-local addresses blocked at connect time
// (no DNS-rebinding gap), redirects checked again, 5 s timeout, max. 2 MB.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';

const blocked = new net.BlockList();
for (const [addr, prefix] of [
	['0.0.0.0', 8],
	['10.0.0.0', 8],
	['100.64.0.0', 10],
	['127.0.0.0', 8],
	['169.254.0.0', 16],
	['172.16.0.0', 12],
	['192.0.0.0', 24],
	['192.0.2.0', 24],
	['192.88.99.0', 24],
	['192.168.0.0', 16],
	['198.18.0.0', 15],
	['198.51.100.0', 24],
	['203.0.113.0', 24],
	['224.0.0.0', 4],
	['240.0.0.0', 4]
] as const) {
	blocked.addSubnet(addr, prefix, 'ipv4');
}
for (const [addr, prefix] of [
	['::', 128],
	['::1', 128],
	['64:ff9b::', 96],
	['100::', 64],
	['2001:db8::', 32],
	['fc00::', 7],
	['fe80::', 10],
	['ff00::', 8]
] as const) {
	blocked.addSubnet(addr, prefix, 'ipv6');
}

export function isBlockedAddress(ip: string): boolean {
	const family = net.isIP(ip);
	if (family === 4) return blocked.check(ip, 'ipv4');
	if (family === 6) {
		// IPv4-mapped addresses are checked as IPv4 (a ::ffff:0:0/96 rule would also match plain IPv4).
		const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
		if (mapped) return blocked.check(mapped[1], 'ipv4');
		return blocked.check(ip, 'ipv6');
	}
	return true;
}

export class SsrfError extends Error {}
/** The target itself is not allowed (address, host, protocol). Never retried another way. */
export class BlockedTargetError extends SsrfError {}

const safeLookup: net.LookupFunction = (hostname, options, callback) => {
	dns.lookup(hostname, { all: true }, (err, addresses) => {
		if (err) return callback(err, '', 0);
		const list = addresses;
		const bad = list.find((a) => isBlockedAddress(a.address));
		if (!list.length || bad) {
			return callback(new BlockedTargetError(`blocked address for ${hostname}`), '', 0);
		}
		const first = list[0];
		if ((options as { all?: boolean }).all) {
			(callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
		} else callback(null, first.address, first.family);
	});
};

export interface SafeResponse {
	url: string;
	status: number;
	contentType: string;
	body: Buffer;
}

export interface SafeFetchOptions {
	timeoutMs?: number;
	maxBytes?: number;
	maxRedirects?: number;
	accept?: string;
}

export function checkUrl(raw: string): URL {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		throw new BlockedTargetError('invalid url');
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:')
		throw new BlockedTargetError('protocol');
	if (url.username || url.password) throw new BlockedTargetError('credentials');
	const host = url.hostname.replace(/^\[|\]$/g, '');
	if (net.isIP(host) && isBlockedAddress(host)) throw new BlockedTargetError('blocked address');
	if (
		host === 'localhost' ||
		host.endsWith('.localhost') ||
		host.endsWith('.local') ||
		host.endsWith('.internal')
	) {
		throw new BlockedTargetError('blocked host');
	}
	return url;
}

export async function safeFetch(raw: string, opts: SafeFetchOptions = {}): Promise<SafeResponse> {
	const timeoutMs = opts.timeoutMs ?? 5000;
	const maxBytes = opts.maxBytes ?? 2 * 1024 * 1024;
	const maxRedirects = opts.maxRedirects ?? 3;
	const deadline = Date.now() + timeoutMs;
	let url = checkUrl(raw);
	for (let hop = 0; hop <= maxRedirects; hop++) {
		const res = await requestOnce(url, Math.max(1, deadline - Date.now()), maxBytes, opts.accept);
		if (res.status >= 300 && res.status < 400 && res.location) {
			url = checkUrl(new URL(res.location, url).toString());
			continue;
		}
		return {
			url: url.toString(),
			status: res.status,
			contentType: res.contentType,
			body: res.body
		};
	}
	throw new SsrfError('too many redirects');
}

/**
 * Unpacks compressed responses. Some shops (Amazon) compress even when not asked to. The output
 * is limited too, so a small compressed body cannot blow up memory.
 */
export function decode(body: Buffer, encoding: string | undefined, maxBytes: number): Buffer {
	const opts = { maxOutputLength: maxBytes * 4 };
	switch ((encoding ?? '').trim().toLowerCase()) {
		case 'gzip':
		case 'x-gzip':
			return zlib.gunzipSync(body, opts);
		case 'deflate':
			return zlib.inflateSync(body, opts);
		case 'br':
			return zlib.brotliDecompressSync(body, opts);
		default:
			// Unlabelled gzip (magic bytes 1f 8b) also happens.
			return body[0] === 0x1f && body[1] === 0x8b ? zlib.gunzipSync(body, opts) : body;
	}
}

function requestOnce(url: URL, timeoutMs: number, maxBytes: number, accept?: string) {
	return new Promise<{ status: number; location?: string; contentType: string; body: Buffer }>(
		(resolve, reject) => {
			const mod = url.protocol === 'https:' ? https : http;
			const req = mod.request(
				url,
				{
					method: 'GET',
					lookup: safeLookup,
					timeout: timeoutMs,
					headers: {
						'User-Agent': 'Mozilla/5.0 (compatible; GiftDexLinkPreview/1.0)',
						Accept: accept ?? 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
						'Accept-Language': 'de-CH,de;q=0.9,en;q=0.5',
						'Accept-Encoding': 'gzip, deflate, br'
					}
				},
				(res) => {
					const status = res.statusCode ?? 0;
					const location = res.headers.location;
					const contentType = String(res.headers['content-type'] ?? '');
					if (status >= 300 && status < 400) {
						res.resume();
						return resolve({ status, location, contentType, body: Buffer.alloc(0) });
					}
					const chunks: Buffer[] = [];
					let size = 0;
					res.on('data', (c: Buffer) => {
						size += c.length;
						if (size > maxBytes) {
							req.destroy(new SsrfError('too large'));
							return;
						}
						chunks.push(c);
					});
					res.on('end', () => {
						try {
							const body = decode(Buffer.concat(chunks), res.headers['content-encoding'], maxBytes);
							resolve({ status, contentType, body });
						} catch (e) {
							reject(e instanceof RangeError ? new SsrfError('too large') : (e as Error));
						}
					});
					res.on('error', reject);
				}
			);
			const timer = setTimeout(() => req.destroy(new SsrfError('timeout')), timeoutMs);
			req.on('timeout', () => req.destroy(new SsrfError('timeout')));
			req.on('error', (e) => {
				clearTimeout(timer);
				reject(e);
			});
			req.on('close', () => clearTimeout(timer));
			req.end();
		}
	);
}
