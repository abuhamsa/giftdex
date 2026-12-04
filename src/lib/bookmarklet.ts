// The "In GiftDex speichern" bookmarklet. It runs on the shop page in the user's own browser, reads
// what the page shows (JSON-LD Product, OpenGraph, Amazon markup) and opens GiftDex's /add page
// with it. No request to the shop comes from GiftDex, so bot protection does not get in the way.

/** Runs in the shop page. Kept free of outside references: it is serialised with toString(). */
function collect(origin: string) {
	const q = (s: string) => document.querySelector(s);
	const meta = (n: string) =>
		q(`meta[property="${n}"],meta[name="${n}"],meta[itemprop="${n}"]`)?.getAttribute('content') ??
		'';
	type Obj = Record<string, unknown>;
	const isProduct = (o: Obj) => {
		const t = o['@type'];
		return t === 'Product' || (Array.isArray(t) && t.includes('Product'));
	};
	const find = (o: unknown, depth = 0): Obj | undefined => {
		if (!o || typeof o !== 'object' || depth > 6) return undefined;
		if (Array.isArray(o)) {
			for (const x of o) {
				const r = find(x, depth + 1);
				if (r) return r;
			}
			return undefined;
		}
		const obj = o as Obj;
		return isProduct(obj)
			? obj
			: (find(obj['@graph'], depth + 1) ?? find(obj.mainEntity, depth + 1));
	};
	let product: Obj = {};
	for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
		try {
			const p = find(JSON.parse(s.textContent ?? ''));
			if (p) {
				product = p;
				break;
			}
		} catch {
			// ignore broken JSON-LD
		}
	}
	const first = (v: unknown): unknown => (Array.isArray(v) ? v[0] : v);
	const offer = (first(product.offers) ?? {}) as Obj;
	const ldImage = first(product.image);
	const text = (s: string) => (q(s) as HTMLElement | null)?.innerText?.trim() ?? '';
	const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
	const abs = (v: string) => {
		try {
			return v ? new URL(v, location.href).href : '';
		} catch {
			return '';
		}
	};
	const amazonPrice =
		text('#corePriceDisplay_desktop_feature_div .a-offscreen') ||
		text('#corePrice_feature_div .a-offscreen');
	const data: Record<string, string> = {
		url: location.href,
		title:
			str(product.name) ||
			text('#productTitle') ||
			meta('og:title') ||
			text('h1') ||
			document.title,
		price:
			str(offer.price) ||
			str(offer.lowPrice) ||
			meta('product:price:amount') ||
			amazonPrice ||
			(q('[itemprop=price]')?.getAttribute('content') ?? ''),
		currency:
			str(offer.priceCurrency) ||
			meta('product:price:currency') ||
			(/CHF/.test(amazonPrice) ? 'CHF' : /€/.test(amazonPrice) ? 'EUR' : ''),
		image: abs(
			str(ldImage) ||
				str((ldImage as Obj | undefined)?.url) ||
				((q('#landingImage') as HTMLElement | null)?.dataset.oldHires ?? '') ||
				meta('og:image')
		)
	};
	for (const k of Object.keys(data)) if (!data[k]) delete data[k];
	window.open(`${origin}/add?${new URLSearchParams(data).toString()}`, '_blank');
}

export function bookmarkletHref(origin: string): string {
	const code = `(${collect.toString()})(${JSON.stringify(origin)})`;
	return `javascript:${encodeURIComponent(code)}`;
}
