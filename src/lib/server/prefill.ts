// Values handed over by the bookmarklet or the phone's share menu (query string of /add and
// /p/<id>/new). Only used to pre-fill the form; nothing is saved without the user.
import { parsePrice } from '../price';
import { normalizeLink } from './links/tracking';

export interface Prefill {
	url: string | null;
	title: string | null;
	priceCents: number | null;
	currency: string | null;
	imageUrl: string | null;
}

const clean = (v: string | null, max: number) =>
	v?.replace(/\s+/g, ' ').trim().slice(0, max) || null;

export function readPrefill(params: URLSearchParams): Prefill | null {
	// The share menu often puts the link into "text" ("Schau mal: https://…").
	const rawUrl = params.get('url') || /https?:\/\/\S+/.exec(params.get('text') ?? '')?.[0] || null;
	const url = normalizeLink(rawUrl, true);
	const title = clean(params.get('title'), 200);
	const image = params.get('image');
	const prefill: Prefill = {
		url,
		title: title && !/^https?:\/\//.test(title) ? title : null,
		priceCents: parsePrice(params.get('price')),
		currency: clean(params.get('currency'), 5)?.toUpperCase() ?? null,
		imageUrl: image && /^https?:\/\//i.test(image) ? image.slice(0, 2000) : null
	};
	return prefill.url || prefill.title ? prefill : null;
}

export function prefillQuery(p: Prefill): string {
	const q = new URLSearchParams();
	if (p.url) q.set('url', p.url);
	if (p.title) q.set('title', p.title);
	if (p.priceCents != null) q.set('price', String(p.priceCents / 100));
	if (p.currency) q.set('currency', p.currency);
	if (p.imageUrl) q.set('image', p.imageUrl);
	return q.toString();
}
