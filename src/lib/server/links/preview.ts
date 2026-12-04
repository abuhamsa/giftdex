// Link preview: title, image and price from the shop page, server side only (OpenGraph, product
// meta tags and JSON-LD "Product"). The image is downloaded and stored, so the browser never loads
// anything from third parties.
import { titleFromUrl } from '../../links';
import { parsePrice } from '../../price';
import { log } from '../log';
import { storeImage } from '../images';
import { shopFetch } from './impersonate';

export interface LinkPreview {
	title?: string;
	description?: string;
	priceCents?: number;
	currency?: string;
	site: string;
	image?: string;
	/** the shop did not answer or refused automatic requests; title is guessed from the URL */
	blocked?: boolean;
}

export interface ParsedPreview extends Omit<LinkPreview, 'image'> {
	imageUrl?: string;
}

function decodeEntities(s: string): string {
	return s
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&nbsp;/g, ' ')
		.replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
		.replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
		.replace(/\s+/g, ' ')
		.trim();
}

function meta(html: string, names: string[]): string | undefined {
	for (const name of names) {
		const re = new RegExp(
			`<meta[^>]+(?:property|name|itemprop)=["']${name.replace(/[.:]/g, '\\$&')}["'][^>]*>`,
			'i'
		);
		const tag = re.exec(html)?.[0];
		const content = tag ? /content=(["'])(.*?)\1/i.exec(tag)?.[2] : undefined;
		if (content) return decodeEntities(content);
	}
	return undefined;
}

type Json = Record<string, unknown>;

function findProduct(node: unknown, depth = 0): Json | undefined {
	if (!node || typeof node !== 'object' || depth > 6) return undefined;
	if (Array.isArray(node)) {
		for (const n of node) {
			const found = findProduct(n, depth + 1);
			if (found) return found;
		}
		return undefined;
	}
	const obj = node as Json;
	const type = obj['@type'];
	if (type === 'Product' || (Array.isArray(type) && type.includes('Product'))) return obj;
	return findProduct(obj['@graph'], depth + 1) ?? findProduct(obj['mainEntity'], depth + 1);
}

function first(v: unknown): unknown {
	return Array.isArray(v) ? v[0] : v;
}

function jsonLdProduct(html: string) {
	const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
	for (const m of html.matchAll(re)) {
		let data: unknown;
		try {
			data = JSON.parse(m[1].trim());
		} catch {
			continue;
		}
		const product = findProduct(data);
		if (!product) continue;
		const offer = first(product.offers) as Json | undefined;
		const price =
			offer?.price ?? offer?.lowPrice ?? (first(offer?.priceSpecification) as Json)?.price;
		const img = first(product.image);
		return {
			name: typeof product.name === 'string' ? decodeEntities(product.name) : undefined,
			price: typeof price === 'string' || typeof price === 'number' ? price : undefined,
			currency: typeof offer?.priceCurrency === 'string' ? offer.priceCurrency : undefined,
			image:
				typeof img === 'string'
					? img
					: typeof (img as Json)?.url === 'string'
						? ((img as Json).url as string)
						: undefined
		};
	}
	return undefined;
}

/**
 * Amazon has no OpenGraph tags; title, picture and price sit in its own markup. Used only for
 * whatever JSON-LD and meta tags did not provide.
 */
function amazonProduct(html: string) {
	if (!html.includes('id="productTitle"')) return undefined;
	const title = /id="productTitle"[^>]*>([^<]+)</.exec(html)?.[1];
	const image =
		/data-old-hires="(https:[^"]+)"/.exec(html)?.[1] ??
		/"hiRes":"(https:[^"]+)"/.exec(html)?.[1] ??
		/id="landingImage"[^>]*src="(https:[^"]+)"/.exec(html)?.[1];
	const core = html.indexOf('corePrice');
	const offscreen =
		core >= 0 ? /class="a-offscreen">([^<]{1,30})</.exec(html.slice(core))?.[1] : undefined;
	const amount = /"priceAmount":([\d.]+)/.exec(html)?.[1];
	const symbol = offscreen ? decodeEntities(offscreen) : undefined;
	const currency = symbol?.includes('CHF')
		? 'CHF'
		: symbol && /€|EUR/.test(symbol)
			? 'EUR'
			: undefined;
	return {
		name: title ? decodeEntities(title) : undefined,
		image,
		price: amount ?? symbol,
		currency
	};
}

export function parsePreview(html: string, pageUrl: string): ParsedPreview {
	const head = html.slice(0, 1_500_000);
	const ld = jsonLdProduct(head);
	const amazon = amazonProduct(html);
	const titleTag = /<title[^>]*>([^<]*)<\/title>/i.exec(head)?.[1];
	const title =
		ld?.name ??
		meta(head, ['og:title', 'twitter:title']) ??
		amazon?.name ??
		(titleTag ? decodeEntities(titleTag) : undefined);
	const description = meta(head, ['og:description', 'description', 'twitter:description']);
	const priceRaw =
		ld?.price ?? meta(head, ['product:price:amount', 'og:price:amount', 'price']) ?? amazon?.price;
	const currency =
		ld?.currency ??
		meta(head, ['product:price:currency', 'og:price:currency', 'priceCurrency']) ??
		amazon?.currency;
	const image =
		ld?.image ??
		meta(head, ['og:image', 'og:image:url', 'og:image:secure_url', 'twitter:image']) ??
		amazon?.image;
	let imageUrl: string | undefined;
	try {
		imageUrl = image ? new URL(image, pageUrl).toString() : undefined;
	} catch {
		imageUrl = undefined;
	}
	const priceCents = parsePrice(priceRaw ?? null) ?? undefined;
	return {
		title: title?.slice(0, 200),
		description: description?.slice(0, 500),
		priceCents,
		currency: currency?.toUpperCase().slice(0, 5),
		site: new URL(pageUrl).hostname.replace(/^www\./, ''),
		imageUrl
	};
}

function fallback(url: string): LinkPreview {
	return {
		site: new URL(url).hostname.replace(/^www\./, ''),
		title: titleFromUrl(url) ?? undefined,
		blocked: true
	};
}

export async function fetchPreview(url: string, uid: number): Promise<LinkPreview> {
	let page;
	try {
		page = await shopFetch(url, { maxBytes: 3 * 1024 * 1024, timeoutMs: 6000 });
	} catch (err) {
		log.info({ err: (err as Error).message }, 'link preview failed');
		return fallback(url);
	}
	if (page.status !== 200 || !/html/i.test(page.contentType)) {
		log.info({ status: page.status }, 'link preview refused');
		return fallback(url);
	}
	const { imageUrl, ...preview } = parsePreview(page.body.toString('utf8'), page.url);
	const result: LinkPreview = {
		...preview,
		title: preview.title ?? titleFromUrl(url) ?? undefined
	};
	if (imageUrl) {
		try {
			const img = await shopFetch(imageUrl, { accept: 'image/*', maxBytes: 5 * 1024 * 1024 });
			if (img.status === 200) result.image = await storeImage(img.body, uid);
		} catch {
			// a preview without image is fine
		}
	}
	return result;
}
