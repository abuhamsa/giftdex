import { CAN_SEE, ROLE, AccessError, requireRole } from './access';
import { sqlite } from './db';
import type { PersonSizes, Role } from './db/schema';
import { CATEGORY, PERSON_COLORS } from '../catalog';

export interface PersonSummary {
	id: number;
	name: string;
	nickname: string | null;
	/** '' = no avatar */
	emoji: string;
	/** uploaded picture, wins over the emoji */
	photo: string | null;
	color: string;
	birthday: string | null;
	interests: string[];
	role: Role;
	ownerName: string;
	shareCount: number;
	openCount: number;
	giftedCount: number;
	totalCount: number;
	/** number of occasions (dex entries) */
	eventCount: number;
}

export interface PersonDetail extends PersonSummary {
	sizes: PersonSizes;
	likes: string | null;
	dislikes: string | null;
	hasAlready: string | null;
	notes: string | null;
	linkedUserId: number | null;
	linkedUserName: string | null;
	ownerId: number;
}

export interface ShareEntry {
	userId: number;
	name: string;
	username: string;
	role: 'view' | 'edit';
}

export interface PersonInput {
	name: string;
	nickname: string | null;
	emoji: string;
	photo: string | null;
	color: string;
	birthday: string | null;
	interests: string[];
	sizes: PersonSizes;
	likes: string | null;
	dislikes: string | null;
	hasAlready: string | null;
	notes: string | null;
}

const SUMMARY_COLUMNS = `
	p.id, p.name, p.nickname, p.emoji, p.photo, p.color, p.birthday, p.interests,
	${ROLE} AS role,
	o.name AS ownerName,
	(SELECT COUNT(*) FROM person_shares s2 WHERE s2.person_id = p.id) AS shareCount,
	(SELECT COUNT(*) FROM ideas i WHERE i.person_id = p.id AND i.status <> 'gifted') AS openCount,
	(SELECT COUNT(*) FROM ideas i WHERE i.person_id = p.id AND i.status = 'gifted') AS giftedCount,
	(SELECT COUNT(*) FROM ideas i WHERE i.person_id = p.id) AS totalCount,
	(SELECT COUNT(*) FROM events e WHERE e.person_id = p.id) AS eventCount`;

function parseJson<T>(raw: unknown, fallback: T): T {
	try {
		return typeof raw === 'string' ? (JSON.parse(raw) as T) : fallback;
	} catch {
		return fallback;
	}
}

function toSummary(row: Record<string, unknown>): PersonSummary {
	return {
		...(row as unknown as PersonSummary),
		interests: parseJson<string[]>(row.interests, []).filter((k) => k in CATEGORY)
	};
}

export function listPersons(uid: number): PersonSummary[] {
	const rows = sqlite()
		.prepare(
			`SELECT ${SUMMARY_COLUMNS} FROM persons p JOIN users o ON o.id = p.owner_id
			 WHERE ${CAN_SEE} ORDER BY p.name COLLATE NOCASE`
		)
		.all({ uid }) as Record<string, unknown>[];
	return rows.map(toSummary);
}

export function getPerson(uid: number, id: number): PersonDetail | null {
	const row = sqlite()
		.prepare(
			`SELECT ${SUMMARY_COLUMNS}, p.sizes, p.likes, p.dislikes, p.has_already AS hasAlready,
			   p.notes, p.owner_id AS ownerId, p.linked_user_id AS linkedUserId, lu.name AS linkedUserName
			 FROM persons p JOIN users o ON o.id = p.owner_id
			 LEFT JOIN users lu ON lu.id = p.linked_user_id
			 WHERE p.id = @id AND ${CAN_SEE}`
		)
		.get({ uid, id }) as Record<string, unknown> | undefined;
	if (!row) return null;
	return { ...(toSummary(row) as PersonDetail), sizes: parseJson<PersonSizes>(row.sizes, {}) };
}

export function personRole(uid: number, id: number): Role | null {
	const row = sqlite()
		.prepare(`SELECT ${ROLE} AS role FROM persons p WHERE p.id = @id AND ${CAN_SEE}`)
		.get({ uid, id }) as { role: Role } | undefined;
	return row?.role ?? null;
}

function normalize(input: PersonInput) {
	return {
		name: input.name,
		nickname: input.nickname,
		emoji: input.emoji,
		photo: input.photo,
		color: input.color in PERSON_COLORS ? input.color : 'pink',
		birthday: input.birthday,
		interests: JSON.stringify([...new Set(input.interests.filter((k) => k in CATEGORY))]),
		sizes: JSON.stringify(input.sizes),
		likes: input.likes,
		dislikes: input.dislikes,
		hasAlready: input.hasAlready,
		notes: input.notes
	};
}

export function createPerson(uid: number, input: PersonInput): number {
	const row = sqlite()
		.prepare(
			`INSERT INTO persons (owner_id, name, nickname, emoji, photo, color, birthday, interests, sizes,
			   likes, dislikes, has_already, notes)
			 VALUES (@uid, @name, @nickname, @emoji, @photo, @color, @birthday, @interests, @sizes,
			   @likes, @dislikes, @hasAlready, @notes) RETURNING id`
		)
		.get({ uid, ...normalize(input) }) as { id: number };
	return row.id;
}

/** Returns the picture that was replaced, so the caller can delete it. */
export function updatePerson(uid: number, id: number, input: PersonInput): string | null {
	requireRole(personRole(uid, id), 'edit');
	const old = sqlite().prepare('SELECT photo FROM persons WHERE id = ?').get(id) as {
		photo: string | null;
	};
	sqlite()
		.prepare(
			`UPDATE persons SET name = @name, nickname = @nickname, emoji = @emoji, photo = @photo,
			   color = @color,
			   birthday = @birthday, interests = @interests, sizes = @sizes, likes = @likes,
			   dislikes = @dislikes, has_already = @hasAlready, notes = @notes,
			   updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
			 WHERE id = @id`
		)
		.run({ id, ...normalize(input) });
	return old.photo && old.photo !== input.photo ? old.photo : null;
}

/** Sets the birthday from the form of a new birthday entry. */
export function setBirthday(uid: number, id: number, birthday: string): void {
	requireRole(personRole(uid, id), 'edit');
	sqlite()
		.prepare(
			`UPDATE persons SET birthday = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`
		)
		.run(birthday, id);
}

export function deletePerson(uid: number, id: number): string[] {
	requireRole(personRole(uid, id), 'owner');
	const db = sqlite();
	const images = db
		.prepare('SELECT image FROM ideas WHERE person_id = ? AND image IS NOT NULL')
		.all(id) as { image: string }[];
	const photo = db.prepare('SELECT photo FROM persons WHERE id = ?').get(id) as {
		photo: string | null;
	};
	db.prepare('DELETE FROM persons WHERE id = ?').run(id);
	return [...images.map((r) => r.image), ...(photo.photo ? [photo.photo] : [])];
}

// --- sharing -------------------------------------------------------------------------------

export function listShares(personId: number): ShareEntry[] {
	return sqlite()
		.prepare(
			`SELECT s.user_id AS userId, u.name, u.username, s.role FROM person_shares s
			 JOIN users u ON u.id = s.user_id WHERE s.person_id = ? ORDER BY u.name COLLATE NOCASE`
		)
		.all(personId) as ShareEntry[];
}

/** Everyone who knows about this person's ideas (owner + shares), for display. */
export function listMembers(personId: number): { userId: number; name: string; role: Role }[] {
	return sqlite()
		.prepare(
			`SELECT u.id AS userId, u.name, 'owner' AS role FROM persons p JOIN users u ON u.id = p.owner_id
			 WHERE p.id = @id
			 UNION ALL
			 SELECT u.id, u.name, s.role FROM person_shares s JOIN users u ON u.id = s.user_id
			 WHERE s.person_id = @id`
		)
		.all({ id: personId }) as { userId: number; name: string; role: Role }[];
}

export function listUsers(): { id: number; name: string; username: string }[] {
	return sqlite()
		.prepare('SELECT id, name, username FROM users ORDER BY name COLLATE NOCASE')
		.all() as { id: number; name: string; username: string }[];
}

function linkedUser(personId: number): { ownerId: number; linkedUserId: number | null } {
	const row = sqlite()
		.prepare('SELECT owner_id AS ownerId, linked_user_id AS linkedUserId FROM persons WHERE id = ?')
		.get(personId) as { ownerId: number; linkedUserId: number | null } | undefined;
	if (!row) throw new AccessError(404);
	return row;
}

export class ShareError extends Error {
	constructor(public code: 'self' | 'linked' | 'unknown_user') {
		super(code);
	}
}

export function setShare(uid: number, personId: number, userId: number, role: 'view' | 'edit') {
	requireRole(personRole(uid, personId), 'owner');
	const p = linkedUser(personId);
	if (userId === p.ownerId) throw new ShareError('self');
	if (userId === p.linkedUserId) throw new ShareError('linked');
	const exists = sqlite().prepare('SELECT 1 FROM users WHERE id = ?').get(userId);
	if (!exists) throw new ShareError('unknown_user');
	sqlite()
		.prepare(
			`INSERT INTO person_shares (person_id, user_id, role) VALUES (?, ?, ?)
			 ON CONFLICT (person_id, user_id) DO UPDATE SET role = excluded.role`
		)
		.run(personId, userId, role);
}

export function removeShare(uid: number, personId: number, userId: number) {
	// Owners remove anyone; everyone else can only leave.
	const role = requireRole(personRole(uid, personId), 'view');
	if (role !== 'owner' && userId !== uid) throw new AccessError(403);
	sqlite()
		.prepare('DELETE FROM person_shares WHERE person_id = ? AND user_id = ?')
		.run(personId, userId);
}

/** Links (or unlinks) the person's own GiftDex account. That account loses all access. */
export function setLinkedUser(uid: number, personId: number, userId: number | null) {
	requireRole(personRole(uid, personId), 'owner');
	if (userId === uid) throw new ShareError('self');
	if (userId !== null && !sqlite().prepare('SELECT 1 FROM users WHERE id = ?').get(userId)) {
		throw new ShareError('unknown_user');
	}
	const db = sqlite();
	db.transaction(() => {
		db.prepare('UPDATE persons SET linked_user_id = ? WHERE id = ?').run(userId, personId);
		if (userId !== null) {
			db.prepare('DELETE FROM person_shares WHERE person_id = ? AND user_id = ?').run(
				personId,
				userId
			);
		}
	})();
}
