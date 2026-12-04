import { error, json } from '@sveltejs/kit';
import {
	hasSubscription,
	isSubscription,
	pushToUser,
	removeSubscription,
	saveSubscription
} from '#lib/server/push.ts';
import { allow } from '#lib/server/ratelimit.ts';
import type { RequestHandler } from './$types';

interface Body {
	action?: unknown;
	subscription?: unknown;
	endpoint?: unknown;
}

// Push subscriptions of the installed app: subscribe, unsubscribe, status, test.
export const POST: RequestHandler = async ({ request, locals }) => {
	const uid = locals.user.id;
	const body = (await request.json().catch(() => null)) as Body | null;
	const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
	switch (body?.action) {
		case 'subscribe':
			if (!isSubscription(body.subscription)) error(400, 'Ungültiges Abo');
			saveSubscription(uid, body.subscription);
			return json({ ok: true });
		case 'unsubscribe':
			removeSubscription(uid, endpoint);
			return json({ ok: true });
		case 'status':
			return json({ subscribed: hasSubscription(uid, endpoint) });
		case 'test': {
			if (!allow(`push:${uid}`, 5)) error(429, 'Zu viele Anfragen, bitte kurz warten');
			const delivered = await pushToUser(uid, {
				title: '🎁 GiftDex',
				body: 'So sehen Erinnerungen aus. Alles bereit!',
				url: '/einrichten',
				tag: 'test'
			});
			return json({ delivered });
		}
		default:
			error(400, 'Unbekannte Aktion');
	}
};
