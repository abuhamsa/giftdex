import { error, json } from '@sveltejs/kit';
import { fetchPreview } from '#lib/server/links/preview.ts';
import { normalizeLink } from '#lib/server/links/tracking.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
	const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
	const url = typeof body?.url === 'string' ? normalizeLink(body.url.slice(0, 2000), true) : null;
	if (!url) error(400, 'Ungültiger Link');
	if (!allow(`fetch:${locals.user.id}`)) error(429, 'Zu viele Anfragen, bitte kurz warten');
	const preview = await fetchPreview(url, locals.user.id);
	return json({ url, ...preview });
};
