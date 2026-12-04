import { beforeEach, describe, expect, it, vi } from 'vitest';

// No real requests: the plain fetch, impit and DNS are replaced.
const safeFetch = vi.fn();
const impitFetch = vi.fn();
const lookup = vi.fn();

vi.mock('#lib/server/links/ssrf.ts', async (orig) => ({
	...(await orig<typeof import('#lib/server/links/ssrf.ts')>()),
	safeFetch
}));
vi.mock('impit', () => ({
	Impit: class {
		fetch = impitFetch;
	}
}));
vi.mock('node:dns/promises', () => ({ default: { lookup } }));

const { shopFetch } = await import('#lib/server/links/impersonate.ts');
const { BlockedTargetError, SsrfError } = await import('#lib/server/links/ssrf.ts');

function impitResponse(
	status: number,
	body = '<title>ok</title>',
	headers: Record<string, string> = {}
) {
	return {
		status,
		headers: new Headers({ 'content-type': 'text/html', ...headers }),
		bytes: () => Promise.resolve(new TextEncoder().encode(body))
	};
}

describe('shopFetch', () => {
	beforeEach(() => {
		safeFetch.mockReset();
		impitFetch.mockReset();
		lookup.mockReset().mockResolvedValue([{ address: '93.184.215.14', family: 4 }]);
	});

	it('uses the plain request when the shop answers', async () => {
		safeFetch.mockResolvedValue({
			url: 'https://a.example/',
			status: 200,
			contentType: 'text/html',
			body: Buffer.from('x')
		});
		expect((await shopFetch('https://a.example/')).status).toBe(200);
		expect(impitFetch).not.toHaveBeenCalled();
	});

	it('retries refused requests with impit and remembers the host', async () => {
		safeFetch.mockResolvedValue({
			url: 'https://b.example/p',
			status: 403,
			contentType: 'text/html',
			body: Buffer.from('')
		});
		impitFetch.mockResolvedValue(impitResponse(200, '<title>Produkt</title>'));
		const res = await shopFetch('https://b.example/p');
		expect(res.status).toBe(200);
		expect(res.body.toString()).toBe('<title>Produkt</title>');
		await shopFetch('https://b.example/q');
		expect(safeFetch).toHaveBeenCalledTimes(1);
		expect(impitFetch).toHaveBeenCalledTimes(2);
	});

	it('retries timeouts, but never blocked addresses', async () => {
		// safeFetch reports its own timeout as SsrfError
		safeFetch.mockRejectedValueOnce(new SsrfError('timeout'));
		impitFetch.mockResolvedValue(impitResponse(200));
		expect((await shopFetch('https://c.example/')).status).toBe(200);

		safeFetch.mockRejectedValueOnce(new BlockedTargetError('blocked address'));
		await expect(shopFetch('https://d.example/')).rejects.toBeInstanceOf(BlockedTargetError);
		expect(impitFetch).toHaveBeenCalledTimes(1);
	});

	it('checks addresses and redirects before impit connects', async () => {
		safeFetch.mockResolvedValue({ url: '', status: 403, contentType: '', body: Buffer.from('') });
		lookup.mockResolvedValueOnce([{ address: '192.168.1.5', family: 4 }]);
		await expect(shopFetch('https://e.example/')).rejects.toBeInstanceOf(BlockedTargetError);
		expect(impitFetch).not.toHaveBeenCalled();

		impitFetch.mockResolvedValueOnce(
			impitResponse(302, '', { location: 'http://127.0.0.1/admin' })
		);
		await expect(shopFetch('https://f.example/')).rejects.toBeInstanceOf(BlockedTargetError);
		expect(impitFetch).toHaveBeenCalledTimes(1);
	});

	it('refuses bodies over the limit', async () => {
		safeFetch.mockResolvedValue({ url: '', status: 403, contentType: '', body: Buffer.from('') });
		impitFetch.mockResolvedValue(impitResponse(200, 'x'.repeat(2000)));
		await expect(shopFetch('https://g.example/', { maxBytes: 1000 })).rejects.toBeInstanceOf(
			SsrfError
		);
	});
});
