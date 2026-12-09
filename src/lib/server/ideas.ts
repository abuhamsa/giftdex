import { CAN_SEE, ROLE, AccessError, canEdit, requireRole } from './access';
import { sqlite } from './db';
import type { IdeaStatus, Role } from './db/schema';
import { eventRole } from './events';
import { listMembers, personRole } from './persons';
import { CATEGORY } from '../catalog';
import { todayIso } from '../dates';

export interface IdeaView {
	id: number;
	personId: number;
	/** the entry ("Petra · Geburtstag") the idea is collected for */
	eventId: number;
	eventOccasion: string;
	eventTitle: string | null;
	personName: string;
	personEmoji: string;
	personColor: string;
	title: string;
	description: string | null;
	url: string | null;
	site: string | null;
	image: string | null;
	priceCents: number | null;
	currency: string;
	category: string;
	giver: string | null;
	status: IdeaStatus;
	statusBy: number | null;
	statusByName: string | null;
	statusAt: string | null;
	giftedOn: string | null;
	createdAt: string;
	createdBy: number | null;
	createdByName: string | null;
	avgRating: number | null;
	ratingCount: number;
	myRating: number | null;
	favorite: boolean;
	favoriteCount: number;
	commentCount: number;
	role: Role;
}

export interface IdeaInput {
	title: string;
	description: string | null;
	url: string | null;
	site: string | null;
	image: string | null;
	priceCents: number | null;
	category: string;
	giver: string | null;
}

const COLUMNS = `
	i.id, i.person_id AS personId, i.event_id AS eventId, e.occasion AS eventOccasion,
	e.title AS eventTitle, p.name AS personName, p.emoji AS personEmoji, p.color AS personColor,
	i.title, i.description, i.url, i.site, i.image, i.price_cents AS priceCents, i.currency,
	i.category, i.giver, i.status, i.status_by AS statusBy, su.name AS statusByName,
	i.status_at AS statusAt, i.gifted_on AS giftedOn, i.created_at AS createdAt,
	i.created_by AS createdBy, cu.name AS createdByName,
	(SELECT AVG(r.value) FROM ratings r WHERE r.idea_id = i.id) AS avgRating,
	(SELECT COUNT(*) FROM ratings r WHERE r.idea_id = i.id) AS ratingCount,
	(SELECT r.value FROM ratings r WHERE r.idea_id = i.id AND r.user_id = @uid) AS myRating,
	EXISTS (SELECT 1 FROM favorites f WHERE f.idea_id = i.id AND f.user_id = @uid) AS favorite,
	(SELECT COUNT(*) FROM favorites f WHERE f.idea_id = i.id) AS favoriteCount,
	(SELECT COUNT(*) FROM comments c WHERE c.idea_id = i.id) AS commentCount,
	${ROLE} AS role`;

const FROM = `FROM ideas i JOIN persons p ON p.id = i.person_id JOIN events e ON e.id = i.event_id
	LEFT JOIN users su ON su.id = i.status_by
	LEFT JOIN users cu ON cu.id = i.created_by`;

function toView(row: Record<string, unknown>): IdeaView {
	return { ...(row as unknown as IdeaView), favorite: Boolean(row.favorite) };
}

export function listIdeas(
	uid: number,
	opts: { personId?: number; eventId?: number } = {}
): IdeaView[] {
	const where = [opts.personId && 'AND p.id = @personId', opts.eventId && 'AND e.id = @eventId']
		.filter(Boolean)
		.join(' ');
	const rows = sqlite()
		.prepare(`SELECT ${COLUMNS} ${FROM} WHERE ${CAN_SEE} ${where} ORDER BY i.created_at DESC`)
		.all({ uid, personId: opts.personId ?? null, eventId: opts.eventId ?? null }) as Record<
		string,
		unknown
	>[];
	return rows.map(toView);
}

export function getIdea(uid: number, id: number): IdeaView | null {
	const row = sqlite()
		.prepare(`SELECT ${COLUMNS} ${FROM} WHERE i.id = @id AND ${CAN_SEE}`)
		.get({ uid, id }) as Record<string, unknown> | undefined;
	return row ? toView(row) : null;
}

function requireIdea(uid: number, id: number): IdeaView {
	const idea = getIdea(uid, id);
	if (!idea) throw new AccessError(404);
	return idea;
}

function normalize(input: IdeaInput) {
	return {
		...input,
		category: input.category in CATEGORY ? input.category : 'other'
	};
}

/** Everyone who sees the person may add ideas to its entries. */
export function createIdea(uid: number, eventId: number, input: IdeaInput): number {
	const ev = eventRole(uid, eventId);
	requireRole(ev?.role, 'view');
	const row = sqlite()
		.prepare(
			`INSERT INTO ideas (person_id, event_id, created_by, title, description, url, site, image,
			   price_cents, category, giver)
			 VALUES (@personId, @eventId, @uid, @title, @description, @url, @site, @image,
			   @priceCents, @category, @giver) RETURNING id`
		)
		.get({ uid, personId: ev!.personId, eventId, ...normalize(input) }) as { id: number };
	return row.id;
}

/** Moves an idea to another entry, also of another person (both must be visible). */
export function moveIdea(uid: number, id: number, eventId: number): void {
	const idea = requireIdea(uid, id);
	if (!canEditIdea(uid, idea)) throw new AccessError(403);
	if (idea.eventId === eventId) return;
	const target = eventRole(uid, eventId);
	requireRole(target?.role, 'view');
	sqlite()
		.prepare(
			`UPDATE ideas SET event_id = @eventId, person_id = @personId,
			   updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = @id`
		)
		.run({ id, eventId, personId: target!.personId });
}

/**
 * Names for the "who gives it" field: everyone who shares this person, then givers already used
 * on ideas the user can see (most used first). Free text, so givers need no GiftDex account.
 */
export function giverSuggestions(uid: number, personId: number): string[] {
	const used = sqlite()
		.prepare(
			`SELECT i.giver AS name FROM ideas i JOIN persons p ON p.id = i.person_id
			 WHERE i.giver IS NOT NULL AND ${CAN_SEE}
			 GROUP BY i.giver ORDER BY MAX(p.id = @personId) DESC, COUNT(*) DESC, i.giver LIMIT 30`
		)
		.all({ uid, personId }) as { name: string }[];
	const members = personRole(uid, personId)
		? listMembers(personId).map((m) => m.name.split(' ')[0] || m.name)
		: [];
	const seen = new Set<string>();
	return [...members, ...used.map((u) => u.name)].filter((n) => {
		const k = n.toLocaleLowerCase('de');
		if (!n || seen.has(k)) return false;
		seen.add(k);
		return true;
	});
}

/** Editors edit every idea; viewers only their own. */
export function canEditIdea(uid: number, idea: Pick<IdeaView, 'role' | 'createdBy'>): boolean {
	return canEdit(idea.role) || idea.createdBy === uid;
}

/** Returns the replaced image name (to delete), if any. */
export function updateIdea(uid: number, id: number, input: IdeaInput): string | null {
	const idea = requireIdea(uid, id);
	if (!canEditIdea(uid, idea)) throw new AccessError(403);
	sqlite()
		.prepare(
			`UPDATE ideas SET title = @title, description = @description, url = @url, site = @site,
			   image = @image, price_cents = @priceCents, category = @category,
			   giver = @giver,
			   updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
			 WHERE id = @id`
		)
		.run({ id, ...normalize(input) });
	return idea.image && idea.image !== input.image ? idea.image : null;
}

/** Returns the image name to delete, if any. */
export function deleteIdea(uid: number, id: number): string | null {
	const idea = requireIdea(uid, id);
	if (!canEditIdea(uid, idea)) throw new AccessError(403);
	sqlite().prepare('DELETE FROM ideas WHERE id = ?').run(id);
	return idea.image;
}

/**
 * Everyone with access may reserve or mark an idea as bought / gifted: that is the point of
 * sharing. Taking back someone else's reservation needs edit rights.
 */
export function setStatus(uid: number, id: number, status: IdeaStatus, giftedOn?: string | null) {
	const idea = requireIdea(uid, id);
	if (
		idea.status !== 'idea' &&
		idea.statusBy !== null &&
		idea.statusBy !== uid &&
		!canEdit(idea.role)
	) {
		throw new AccessError(403);
	}
	const reset = status === 'idea';
	sqlite()
		.prepare(
			`UPDATE ideas SET status = @status, status_by = @by,
			   status_at = CASE WHEN @reset THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%fZ', 'now') END,
			   gifted_on = @giftedOn, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
			 WHERE id = @id`
		)
		.run({
			id,
			status,
			by: reset ? null : uid,
			reset: reset ? 1 : 0,
			giftedOn: status === 'gifted' ? giftedOn || todayIso() : null
		});
}

/** value 0 removes the rating */
export function rate(uid: number, id: number, value: number) {
	requireIdea(uid, id);
	const db = sqlite();
	if (value === 0) {
		db.prepare('DELETE FROM ratings WHERE idea_id = ? AND user_id = ?').run(id, uid);
		return;
	}
	if (!Number.isInteger(value) || value < 1 || value > 5) throw new RangeError('rating');
	db.prepare(
		`INSERT INTO ratings (idea_id, user_id, value) VALUES (?, ?, ?)
		 ON CONFLICT (idea_id, user_id) DO UPDATE SET value = excluded.value`
	).run(id, uid, value);
}

export function setFavorite(uid: number, id: number, on: boolean) {
	requireIdea(uid, id);
	const db = sqlite();
	if (on) {
		db.prepare('INSERT OR IGNORE INTO favorites (idea_id, user_id) VALUES (?, ?)').run(id, uid);
	} else {
		db.prepare('DELETE FROM favorites WHERE idea_id = ? AND user_id = ?').run(id, uid);
	}
}

// --- comments ------------------------------------------------------------------------------

export interface CommentView {
	id: number;
	userId: number | null;
	userName: string | null;
	body: string;
	createdAt: string;
}

export function listComments(uid: number, ideaId: number): CommentView[] {
	requireIdea(uid, ideaId);
	return sqlite()
		.prepare(
			`SELECT c.id, c.user_id AS userId, u.name AS userName, c.body, c.created_at AS createdAt
			 FROM comments c LEFT JOIN users u ON u.id = c.user_id WHERE c.idea_id = ? ORDER BY c.id`
		)
		.all(ideaId) as CommentView[];
}

export function addComment(uid: number, ideaId: number, body: string) {
	requireIdea(uid, ideaId);
	sqlite()
		.prepare('INSERT INTO comments (idea_id, user_id, body) VALUES (?, ?, ?)')
		.run(ideaId, uid, body);
}

export function deleteComment(uid: number, commentId: number) {
	const row = sqlite()
		.prepare('SELECT idea_id AS ideaId, user_id AS userId FROM comments WHERE id = ?')
		.get(commentId) as { ideaId: number; userId: number | null } | undefined;
	if (!row) throw new AccessError(404);
	const idea = requireIdea(uid, row.ideaId);
	if (row.userId !== uid && !canEdit(idea.role)) throw new AccessError(403);
	sqlite().prepare('DELETE FROM comments WHERE id = ?').run(commentId);
}
