// Login comes from Authentik forward auth: SWAG checks the session and passes the user in headers.
// The container is only reachable through SWAG (no published ports), so the headers are trusted.
import { config } from './config';
import { sqlite } from './db';
import type { User } from './db/schema';

/**
 * HTTP headers arrive as Latin-1; Authentik sends UTF-8. Decode the bytes as UTF-8 (twice at most,
 * in case a proxy already re-encoded them). Plain ASCII and real Latin-1 text stay unchanged.
 */
export function decodeHeader(raw: string | null): string {
	if (!raw) return '';
	let value = raw;
	for (let i = 0; i < 2; i++) {
		if ([...value].some((c) => c.charCodeAt(0) > 0xff) || !/[\x80-\xff]/.test(value)) break;
		try {
			const bytes = Uint8Array.from(value, (c) => c.charCodeAt(0));
			value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
		} catch {
			break;
		}
	}
	return value.trim();
}

export interface Identity {
	uid: string;
	username: string;
	name: string;
	email: string | null;
}

export function identityFromHeaders(headers: Headers): Identity | null {
	const h = config().headers;
	const uid = decodeHeader(headers.get(h.uid));
	if (!uid) {
		const dev = config().devUser;
		return dev ? { uid: `dev:${dev}`, username: dev, name: dev, email: null } : null;
	}
	const username = decodeHeader(headers.get(h.username)) || uid;
	const name = decodeHeader(headers.get(h.name)) || username;
	const email = decodeHeader(headers.get(h.email)) || null;
	return {
		uid: uid.slice(0, 200),
		username: username.slice(0, 100),
		name: name.slice(0, 100),
		email: email?.slice(0, 200) ?? null
	};
}

const SELECT = `SELECT id, auth_uid AS authUid, username, name, email, created_at AS createdAt,
	last_seen_at AS lastSeenAt FROM users`;

/**
 * Finds or creates the user and keeps name and e-mail in sync with Authentik. Writes only when
 * something changed or the last visit is more than an hour ago.
 */
export function upsertUser(id: Identity): User {
	const db = sqlite();
	const existing = db.prepare(`${SELECT} WHERE auth_uid = ?`).get(id.uid) as User | undefined;
	if (
		existing &&
		existing.username === id.username &&
		existing.name === id.name &&
		existing.email === id.email &&
		Date.now() - Date.parse(existing.lastSeenAt) < 3_600_000
	) {
		return existing;
	}
	db.prepare(
		`INSERT INTO users (auth_uid, username, name, email) VALUES (@uid, @username, @name, @email)
		 ON CONFLICT (auth_uid) DO UPDATE SET
		   username = excluded.username, name = excluded.name, email = excluded.email,
		   last_seen_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
	).run(id);
	return db.prepare(`${SELECT} WHERE auth_uid = ?`).get(id.uid) as User;
}
