import { describe, expect, it } from 'vitest';
import { decodeHeader } from '#lib/server/auth.ts';
import { parseIdea, parsePerson } from '#lib/server/forms.ts';
import { parsePreview } from '#lib/server/links/preview.ts';
import { prefillQuery, readPrefill } from '#lib/server/prefill.ts';
import { ftsQuery } from '#lib/server/search.ts';
import { nextBirthday } from '#lib/dates.ts';
import { titleFromUrl } from '#lib/links.ts';
import { parsePrice } from '#lib/price.ts';

describe('parsePrice', () => {
	it.each([
		['49', 4900],
		['49.90', 4990],
		['49,9', 4990],
		['CHF 49.–', 4900],
		["1'299.90", 129990],
		['1.299,90', 129990],
		['1,299.90', 129990],
		['1.299', 129900],
		[' 12.50 € ', 1250],
		[19.95, 1995]
	])('%s -> %i', (input, cents) => {
		expect(parsePrice(input)).toBe(cents);
	});
	it('rejects nonsense', () => {
		expect(parsePrice('gratis')).toBeNull();
		expect(parsePrice('')).toBeNull();
	});
});

describe('nextBirthday', () => {
	const today = new Date(2026, 11, 4); // 4 Dec 2026
	it('counts days and age', () => {
		expect(nextBirthday('1960-12-24', today)).toMatchObject({ days: 20, turns: 66 });
		expect(nextBirthday('12-04', today)).toMatchObject({ days: 0, turns: null });
		expect(nextBirthday('01-01', today)?.days).toBe(28);
	});
	it('handles 29 February', () => {
		expect(nextBirthday('2000-02-29', today)).toMatchObject({ days: 86, turns: 27 });
	});
	it('ignores invalid values', () => {
		expect(nextBirthday('13-40', today)).toBeNull();
		expect(nextBirthday(null, today)).toBeNull();
	});
});

describe('ftsQuery', () => {
	it('quotes every word as prefix', () => {
		expect(ftsQuery('Lego  Star-Wars')).toBe('"Lego"* "Star"* "Wars"*');
		expect(ftsQuery(' "* ')).toBeNull();
	});
});

describe('decodeHeader', () => {
	it('turns Latin-1 encoded UTF-8 back into text', () => {
		const raw = String.fromCharCode(...new TextEncoder().encode('Jana Müller'));
		expect(decodeHeader(raw)).toBe('Jana Müller');
		expect(decodeHeader('Plain')).toBe('Plain');
		expect(decodeHeader(null)).toBe('');
	});
});

describe('forms', () => {
	const fd = (o: Record<string, string | string[]>) => {
		const f = new FormData();
		for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x);
		return f;
	};
	it('parses a person with optional birth year', () => {
		const r = parsePerson(
			fd({ name: ' Mama ', bday_day: '24', bday_month: '12', interests: ['books', 'hack'] })
		);
		expect(r).toMatchObject({
			ok: true,
			data: { name: 'Mama', birthday: '12-24', interests: ['books'] }
		});
		expect(parsePerson(fd({ name: 'X', bday_day: '31', bday_month: '2' })).ok).toBe(false);
		expect(parsePerson(fd({ name: '' })).ok).toBe(false);
	});
	it('parses an idea and strips tracking from links', () => {
		const r = parseIdea(
			fd({
				title: 'Lego',
				url: 'www.shop.ch/p/1?utm_source=x&id=2',
				price: '79.90',
				occasion: 'christmas',
				category: 'toys'
			})
		);
		expect(r).toMatchObject({
			ok: true,
			data: {
				url: 'https://www.shop.ch/p/1?id=2',
				site: 'shop.ch',
				priceCents: 7990,
				occasion: 'christmas',
				category: 'toys'
			}
		});
		expect(parseIdea(fd({ title: 'x', url: 'javascript:alert(1)' })).ok).toBe(false);
		expect(parseIdea(fd({ title: 'x', price: 'viel' })).ok).toBe(false);
	});
});

describe('parsePreview', () => {
	it('prefers JSON-LD product data', () => {
		const html = `<html><head><title>Shop</title>
			<meta property="og:title" content="OG Titel">
			<meta property="og:image" content="/og.jpg">
			<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},
				{"@type":"Product","name":"Kuschel-Drache","image":["https://cdn.shop.ch/d.jpg"],
				 "offers":{"@type":"Offer","price":"34.90","priceCurrency":"chf"}}]}</script></head></html>`;
		expect(parsePreview(html, 'https://www.shop.ch/drache')).toEqual({
			title: 'Kuschel-Drache',
			description: undefined,
			priceCents: 3490,
			currency: 'CHF',
			site: 'shop.ch',
			imageUrl: 'https://cdn.shop.ch/d.jpg'
		});
	});
	it('falls back to OpenGraph and meta tags', () => {
		const html = `<meta property="og:title" content="Tee &amp; Kanne"><meta property="og:image" content="/img/t.png">
			<meta property="product:price:amount" content="1'299.00"><meta property="product:price:currency" content="CHF">`;
		expect(parsePreview(html, 'https://shop.ch/a/b')).toMatchObject({
			title: 'Tee & Kanne',
			priceCents: 129900,
			imageUrl: 'https://shop.ch/img/t.png'
		});
	});
});

describe('decodeHeader, double encoded', () => {
	it('repairs a value that was UTF-8 encoded twice', () => {
		const once = String.fromCharCode(...new TextEncoder().encode('Jörg'));
		const twice = String.fromCharCode(...new TextEncoder().encode(once));
		expect(decodeHeader(twice)).toBe('Jörg');
		expect(decodeHeader('Zoë')).toBe('Zoë'); // real Latin-1 stays
	});
});

describe('titleFromUrl', () => {
	it.each([
		[
			'https://www.digitec.ch/de/s1/product/luckfox-picokvm-lite-kvm-switch-68669801',
			'Luckfox Picokvm Lite Kvm Switch'
		],
		[
			'https://www.galaxus.ch/de/s1/product/lego-classic-steinebox-11717-lego-12345678',
			'Lego Classic Steinebox 11717 Lego'
		],
		[
			'https://www.amazon.de/Kuschel-Drache-Plüschtier-grün/dp/B0ABCDEF12/ref=sr_1_1',
			'Kuschel Drache Plüschtier Grün'
		],
		['https://www.brack.ch/tchibo-tasse-mit-eulen-1234567', 'Tchibo Tasse Mit Eulen'],
		[
			'https://www.exlibris.ch/de/buecher-buch/deutschsprachige-buecher/stieg-larsson/verblendung/id/9783453438200/',
			'Stieg Larsson'
		], // a guess, editable,
		['https://shop.ch/p/12345', null],
		['kein link', null]
	])('%s', (url, title) => {
		expect(titleFromUrl(url)).toBe(title);
	});
});

describe('parsePreview, Amazon', () => {
	it('reads title, picture and price from Amazon markup', () => {
		const html = `<html><head><title>Amazon.de : LEGO</title></head><body>
			<div id="corePriceDisplay_desktop_feature_div"><span class="a-price"><span class="a-offscreen">19,32CHF</span></span></div>
			<span id="productTitle" class="a-size-large">   LEGO® Geniale Maschinen &amp; mehr   </span>
			<img id="landingImage" data-old-hires="https://m.media-amazon.com/images/I/81RA2.jpg" src="https://m.media-amazon.com/images/I/small.jpg">
			<script>{"priceAmount":19.32,"currencySymbol":"CHF"}</script></body></html>`;
		expect(parsePreview(html, 'https://www.amazon.de/dp/3833237058')).toMatchObject({
			title: 'LEGO® Geniale Maschinen & mehr',
			priceCents: 1932,
			currency: 'CHF',
			site: 'amazon.de',
			imageUrl: 'https://m.media-amazon.com/images/I/81RA2.jpg'
		});
	});
});

describe('decode', () => {
	it('unpacks gzip, deflate and brotli, also unlabelled gzip', async () => {
		const zlib = await import('node:zlib');
		const { decode } = await import('#lib/server/links/ssrf.ts');
		const html = Buffer.from('<title>Hallo</title>');
		expect(decode(zlib.gzipSync(html), 'gzip', 1000).toString()).toBe('<title>Hallo</title>');
		expect(decode(zlib.deflateSync(html), 'deflate', 1000).toString()).toBe('<title>Hallo</title>');
		expect(decode(zlib.brotliCompressSync(html), 'br', 1000).toString()).toBe(
			'<title>Hallo</title>'
		);
		expect(decode(zlib.gzipSync(html), undefined, 1000).toString()).toBe('<title>Hallo</title>');
		expect(decode(html, undefined, 1000)).toEqual(html);
		expect(() => decode(zlib.gzipSync(Buffer.alloc(100_000)), 'gzip', 1000)).toThrow(RangeError);
	});
});

describe('readPrefill', () => {
	it('takes what the bookmarklet sends', () => {
		const p = readPrefill(
			new URLSearchParams({
				url: 'https://www.amazon.de/dp/3833237058?tag=abc-21&utm_source=x',
				title: '  LEGO   Maschinen ',
				price: '19,32CHF',
				currency: 'chf',
				image: 'https://m.media-amazon.com/images/I/81RA2.jpg'
			})
		);
		expect(p).toEqual({
			url: 'https://www.amazon.de/dp/3833237058',
			title: 'LEGO Maschinen',
			priceCents: 1932,
			currency: 'CHF',
			imageUrl: 'https://m.media-amazon.com/images/I/81RA2.jpg'
		});
		expect(readPrefill(new URLSearchParams(prefillQuery(p!)))).toEqual(p);
	});

	it('finds the link in shared text and drops unsafe pictures', () => {
		const p = readPrefill(
			new URLSearchParams({
				text: 'Schau mal: https://www.galaxus.ch/de/s1/product/x-123',
				title: 'https://www.galaxus.ch/de/s1/product/x-123',
				image: 'javascript:alert(1)'
			})
		);
		expect(p).toMatchObject({
			url: 'https://www.galaxus.ch/de/s1/product/x-123',
			title: null,
			imageUrl: null
		});
		expect(readPrefill(new URLSearchParams())).toBeNull();
	});
});
