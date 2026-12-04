import { error, json } from '@sveltejs/kit';
import { ImageError, storeImage } from '#lib/server/images.ts';
import { safeFetch } from '#lib/server/links/ssrf.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';

// Loads a picture by URL (from the bookmarklet) and stores it like an upload.
export const POST: RequestHandler = async ({ request, locals }) => {
	const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
	const url = typeof body?.url === 'string' ? body.url.slice(0, 2000) : '';
	if (!/^https?:\/\//i.test(url)) error(400, 'Ungültiger Link');
	if (!allow(`fetch:${locals.user.id}`)) error(429, 'Zu viele Anfragen, bitte kurz warten');
	try {
		const img = await safeFetch(url, { accept: 'image/*', maxBytes: 5 * 1024 * 1024 });
		if (img.status !== 200) return json({ image: null });
		return json({ image: await storeImage(img.body, locals.user.id) });
	} catch (e) {
		if (e instanceof ImageError) return json({ image: null });
		return json({ image: null });
	}
};
