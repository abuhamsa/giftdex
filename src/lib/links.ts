// Link helpers that run on client and server.

const ID_SEGMENT =
	/^(?:[a-z]{0,3}\d[\da-z]{4,}|[A-Z\d]{8,12}|dp|gp|p|product|products|produkt|artikel|item|s\d+|de|fr|it|en|de-ch|fr-ch)$/i;

/**
 * Guesses a readable title from a shop URL's path, e.g.
 * ".../luckfox-picokvm-lite-kvm-switch-68669801" -> "Luckfox Picokvm Lite Kvm Switch".
 * Used right away while the preview loads, and when a shop blocks automatic requests.
 */
export function titleFromUrl(raw: string): string | null {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return null;
	}
	const segments = url.pathname
		.split('/')
		.map((s) => {
			try {
				return decodeURIComponent(s);
			} catch {
				return s;
			}
		})
		.map((s) => s.replace(/\.(html?|php|aspx?)$/i, ''))
		.filter((s) => s && !ID_SEGMENT.test(s));
	// The most descriptive part: the last segment with at least two words.
	const slug = [...segments].reverse().find((s) => /[a-zà-ÿ].*[-_+ ].*[a-zà-ÿ]/i.test(s));
	if (!slug) return null;
	const words = slug
		.split(/[-_+\s]+/)
		.filter((w) => w && !/^\d{7,}$/.test(w) && !/^p?\d{6,}$/i.test(w));
	if (words.length < 2) return null;
	const title = words
		.map((w) => (/^[a-zà-ÿ]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w))
		.join(' ');
	return title.slice(0, 200);
}
