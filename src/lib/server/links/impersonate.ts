// Second attempt for shops whose bot protection refuses plain requests (digitec, Galaxus: Akamai
// looks at the TLS/HTTP2 fingerprint). impit sends the request with a real browser's fingerprint.
// It runs no JavaScript, so it only fetches the page like a browser would on the first visit.
//
// impit resolves host names itself, so the address check happens before each hop. A DNS answer
// that changes between the check and the request (rebinding) is not caught here; safeFetch pins the
// address, which impit cannot. Acceptable: only logged-in family members trigger it, rate limited.
import dns from 'node:dns/promises';
import { log } from '../log';
import {
	BlockedTargetError,
	SsrfError,
	checkUrl,
	isBlockedAddress,
	safeFetch,
	type SafeFetchOptions,
	type SafeResponse
} from './ssrf';

type ImpitClient = import('impit').Impit;
let client: Promise<ImpitClient | null> | undefined;

function impit(): Promise<ImpitClient | null> {
	client ??= import('impit')
		.then(({ Impit }) => new Impit({ browser: 'chrome', followRedirects: false }))
		.catch((err: unknown) => {
			log.warn({ err: (err as Error).message }, 'impit not available');
			return null;
		});
	return client;
}

async function checkAddress(url: URL) {
	const host = url.hostname.replace(/^\[|\]$/g, '');
	const addresses = await dns.lookup(host, { all: true });
	if (!addresses.length || addresses.some((a) => isBlockedAddress(a.address))) {
		throw new BlockedTargetError(`blocked address for ${host}`);
	}
}

/** Like safeFetch, but looks like Chrome. null if impit cannot be loaded on this platform. */
export async function impersonatedFetch(
	raw: string,
	opts: SafeFetchOptions = {}
): Promise<SafeResponse | null> {
	const http = await impit();
	if (!http) return null;
	const timeoutMs = opts.timeoutMs ?? 8000;
	const maxBytes = opts.maxBytes ?? 2 * 1024 * 1024;
	const maxRedirects = opts.maxRedirects ?? 3;
	const deadline = Date.now() + timeoutMs;
	let url = checkUrl(raw);
	for (let hop = 0; hop <= maxRedirects; hop++) {
		await checkAddress(url);
		const res = await http.fetch(url.toString(), {
			redirect: 'manual',
			timeout: Math.max(1, deadline - Date.now()),
			headers: {
				'Accept-Language': 'de-CH,de;q=0.9,en;q=0.5',
				...(opts.accept ? { Accept: opts.accept } : {})
			}
		});
		const location = res.headers.get('location');
		if (res.status >= 300 && res.status < 400 && location) {
			url = checkUrl(new URL(location, url).toString());
			continue;
		}
		if (Number(res.headers.get('content-length') ?? 0) > maxBytes) throw new SsrfError('too large');
		const body = Buffer.from(await res.bytes());
		if (body.length > maxBytes) throw new SsrfError('too large');
		return {
			url: url.toString(),
			status: res.status,
			contentType: res.headers.get('content-type') ?? '',
			body
		};
	}
	throw new SsrfError('too many redirects');
}

/** Hosts that refused the plain request lately: go straight to impit (a refusal can take seconds). */
const stubborn = new Map<string, number>();
const REMEMBER_MS = 24 * 60 * 60 * 1000;

const refused = (status: number) => status === 403 || status === 429 || status >= 500;

/**
 * Plain safeFetch first; if the shop refuses or does not answer, try again with a browser
 * fingerprint. Refused targets (BlockedTargetError: private address, bad URL) are never retried;
 * timeouts are, as Akamai lets refused clients run into one.
 */
export async function shopFetch(raw: string, opts: SafeFetchOptions = {}): Promise<SafeResponse> {
	const host = checkUrl(raw).hostname;
	const known = (stubborn.get(host) ?? 0) > Date.now();
	if (!known) {
		try {
			const res = await safeFetch(raw, opts);
			if (!refused(res.status)) return res;
		} catch (err) {
			if (err instanceof BlockedTargetError) throw err;
		}
	}
	const res = await impersonatedFetch(raw, opts);
	if (!res) throw new Error('shop refused the request');
	log.info({ host, status: res.status }, 'fetched with browser fingerprint');
	if (!refused(res.status)) stubborn.set(host, Date.now() + REMEMBER_MS);
	return res;
}
