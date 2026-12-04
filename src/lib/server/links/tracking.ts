// Removes tracking parameters from shop links (wishlist.strip_tracking).
const EXACT = new Set([
	'fbclid',
	'gclid',
	'gclsrc',
	'dclid',
	'gbraid',
	'wbraid',
	'msclkid',
	'mc_cid',
	'mc_eid',
	'igshid',
	'yclid',
	'_hsenc',
	'_hsmi',
	'mkt_tok',
	'ref',
	'ref_',
	'tag',
	'linkcode',
	'linkid',
	'ascsubtag',
	'psc',
	'pd_rd_r',
	'pd_rd_w',
	'pd_rd_wg',
	'pf_rd_p',
	'pf_rd_r',
	'pf_rd_s',
	'pf_rd_t',
	'pf_rd_i',
	'pf_rd_m',
	'content-id',
	'crid',
	'sprefix',
	'qid',
	'sr',
	'spm',
	'scm',
	'_branch_match_id',
	'srsltid',
	'si',
	'share_id'
]);
const PREFIXES = ['utm_', 'pk_', 'mtm_', 'hsa_', 'oly_', 'vero_', 'pd_rd_', 'pf_rd_', '__'];

export function stripTracking(raw: string): string {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return raw;
	}
	for (const key of [...url.searchParams.keys()]) {
		const k = key.toLowerCase();
		if (EXACT.has(k) || PREFIXES.some((p) => k.startsWith(p))) url.searchParams.delete(key);
	}
	// Amazon: /dp/ASIN/ref=... path segments
	url.pathname = url.pathname.replace(/\/ref=[^/]*$/i, '');
	url.hash = url.hash.startsWith('#:~:') ? '' : url.hash;
	return url.toString();
}

/** Accepts only http(s) links; returns a cleaned string or null. */
export function normalizeLink(raw: string | null | undefined, strip: boolean): string | null {
	const value = raw?.trim();
	if (!value) return null;
	let url: URL;
	try {
		url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
	} catch {
		return null;
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
	const s = url.toString();
	return strip ? stripTracking(s) : s;
}
