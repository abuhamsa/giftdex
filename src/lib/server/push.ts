// Web push (installed app only, see /einrichten). The VAPID keys are generated on first use and
// kept in the database, so there is nothing to configure.
import webpush from 'web-push';
import { config } from './config';
import { sqlite } from './db';
import { log } from './log';

export interface PushPayload {
	title: string;
	body: string;
	/** page to open on tap */
	url: string;
	/** same tag replaces an older notification */
	tag?: string;
}

export interface Subscription {
	endpoint: string;
	keys: { p256dh: string; auth: string };
}

let keys: { publicKey: string; privateKey: string } | undefined;

export function vapidKeys() {
	if (keys) return keys;
	const db = sqlite();
	const row = db.prepare(`SELECT value FROM settings WHERE name = 'vapid'`).get() as
		{ value: string } | undefined;
	if (row) keys = JSON.parse(row.value) as typeof keys;
	else {
		keys = webpush.generateVAPIDKeys();
		db.prepare(`INSERT INTO settings (name, value) VALUES ('vapid', ?)`).run(JSON.stringify(keys));
		log.info('generated web push keys');
	}
	return keys!;
}

export function isSubscription(v: unknown): v is Subscription {
	const s = v as Subscription | null;
	return (
		!!s &&
		typeof s.endpoint === 'string' &&
		/^https:\/\//.test(s.endpoint) &&
		s.endpoint.length < 1000 &&
		typeof s.keys?.p256dh === 'string' &&
		typeof s.keys?.auth === 'string' &&
		s.keys.p256dh.length < 200 &&
		s.keys.auth.length < 100
	);
}

export function saveSubscription(uid: number, s: Subscription): void {
	sqlite()
		.prepare(
			`INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
			 ON CONFLICT (endpoint) DO UPDATE SET user_id = excluded.user_id,
			   p256dh = excluded.p256dh, auth = excluded.auth`
		)
		.run(uid, s.endpoint, s.keys.p256dh, s.keys.auth);
}

export function removeSubscription(uid: number, endpoint: string): void {
	sqlite()
		.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?')
		.run(uid, endpoint);
}

export function hasSubscription(uid: number, endpoint: string): boolean {
	return !!sqlite()
		.prepare('SELECT 1 FROM push_subscriptions WHERE user_id = ? AND endpoint = ?')
		.get(uid, endpoint);
}

export type Sender = (s: Subscription, payload: PushPayload) => Promise<void>;

/** Real sender; tests pass their own. */
export const webPushSender: Sender = async (s, payload) => {
	const k = vapidKeys();
	await webpush.sendNotification(s, JSON.stringify(payload), {
		vapidDetails: {
			subject: config().origin ?? 'https://giftdex.invalid',
			publicKey: k.publicKey,
			privateKey: k.privateKey
		},
		TTL: 24 * 60 * 60,
		timeout: 10_000
	});
};

/** Sends to all devices of a user. Returns how many got it; drops subscriptions that are gone. */
export async function pushToUser(
	uid: number,
	payload: PushPayload,
	send: Sender = webPushSender
): Promise<number> {
	const subs = sqlite()
		.prepare('SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?')
		.all(uid) as { endpoint: string; p256dh: string; auth: string }[];
	let delivered = 0;
	for (const s of subs) {
		try {
			await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
			delivered++;
		} catch (err) {
			const status = (err as { statusCode?: number }).statusCode;
			if (status === 404 || status === 410) {
				sqlite().prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(s.endpoint);
			} else {
				log.warn({ status, err: (err as Error).message }, 'push failed');
			}
		}
	}
	return delivered;
}
