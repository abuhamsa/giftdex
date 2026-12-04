import { error } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { identityFromHeaders, upsertUser } from '#lib/server/auth.ts';
import { config } from '#lib/server/config.ts';
import { cleanupImages } from '#lib/server/images.ts';
import { log } from '#lib/server/log.ts';
import { startReminderScheduler } from '#lib/server/reminders.ts';
import { sqlite } from '#lib/server/db/index.ts';

export const init: ServerInit = () => {
	config(); // fail fast on bad configuration
	sqlite(); // open + migrate
	if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
		cleanupImages();
		setInterval(cleanupImages, 6 * 60 * 60 * 1000).unref();
		startReminderScheduler();
	}
	log.info({ version: config().version }, 'giftdex started');
};

const PUBLIC = ['/healthz', '/manifest.webmanifest', '/favicon', '/icon-'];

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	if (!PUBLIC.some((p) => path.startsWith(p)) && !path.startsWith('/_app/')) {
		const identity = identityFromHeaders(event.request.headers);
		if (!identity) error(401, 'Nicht angemeldet: GiftDex läuft hinter Authentik.');
		event.locals.user = upsertUser(identity);
	}
	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'same-origin');
	return response;
};

export const handleError: HandleServerError = ({ kind, error: err }) => {
	// Unknown errors are logged; the browser only gets a safe message.
	if (kind !== 'unknown') return;
	log.error({ err }, 'unhandled error');
	return { message: 'Da ist etwas schiefgelaufen' };
};
