import { error, json } from '@sveltejs/kit';
import { fetchPreview } from '#lib/server/links/preview.ts';
import { normalizeLink } from '#lib/server/links/tracking.ts';
import type { RequestHandler } from './$types';

// Simple per-user rate limit: the preview fetches third-party pages.
const recent = new Map<number, number[]>();

export const POST: RequestHandler = async ({ request, locals }) => {
	const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
	const url = typeof body?.url === 'string' ? normalizeLink(body.url.slice(0, 2000), true) : null;
	if (!url) error(400, 'Ungültiger Link');
	const now = Date.now();
	const times = (recent.get(locals.user.id) ?? []).filter((t) => now - t < 60_000);
	if (times.length >= 20) error(429, 'Zu viele Anfragen, bitte kurz warten');
	recent.set(locals.user.id, [...times, now]);
	const preview = await fetchPreview(url, locals.user.id);
	return json(preview ? { url, ...preview } : null);
};
