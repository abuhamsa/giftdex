// Occasions of a person, the entries of the dex: "Petra · Geburtstag", "Michael · Weihnachten".
// Ideas are collected under them. Seen by whoever sees the person (CAN_SEE), so the linked account
// never learns about its own surprises. Creating, changing and deleting needs edit rights.
import { CAN_SEE, ROLE, requireRole } from './access';
import { sqlite } from './db';
import type { Role } from './db/schema';
import { personRole } from './persons';
import { OCCASION, occasionLabel } from '../catalog';
import { nextDate, type NextDate } from '../dates';

export interface EventInput {
	occasion: string;
	title: string | null;
	/** "MM-DD" (yearly) or "YYYY-MM-DD"; always null for birthdays (date of the person) */
	date: string | null;
	yearly: boolean;
}

export interface EventSummary {
	id: number;
	personId: number;
	personName: string;
	nickname: string | null;
	/** avatar of the person: '' = none, photo wins over the emoji */
	emoji: string;
	photo: string | null;
	color: string;
	occasion: string;
	title: string | null;
	/** e.g. "🎂 Geburtstag", "💞 Hochzeitstag" */
	label: string;
	/** the entry's date; for birthdays the person's birthday */
	date: string | null;
	yearly: boolean;
	role: Role;
	ownerName: string;
	shareCount: number;
	openCount: number;
	giftedCount: number;
	totalCount: number;
}

export interface Upcoming extends NextDate {
	/** "birthday:<person id>" or "event:<event id>" */
	ref: string;
	personId: number;
	/** the entry to open: the event, or for a birthday the person's birthday entry (if any) */
	eventId: number | null;
	personName: string;
	emoji: string;
	photo: string | null;
	/** e.g. "🎂 Geburtstag", "🎄 Weihnachten", "💞 Hochzeitstag" */
	label: string;
	occasion: string;
}

const SUMMARY = `
	SELECT e.id, e.person_id AS personId, p.name AS personName, p.nickname, p.emoji, p.photo, p.color,
	  e.occasion, e.title,
	  CASE WHEN e.occasion = 'birthday' THEN p.birthday ELSE e.date END AS date,
	  CASE WHEN e.occasion = 'birthday' THEN 1 ELSE e.yearly END AS yearly,
	  ${ROLE} AS role, o.name AS ownerName,
	  (SELECT COUNT(*) FROM person_shares s2 WHERE s2.person_id = p.id) AS shareCount,
	  (SELECT COUNT(*) FROM ideas i WHERE i.event_id = e.id AND i.status <> 'gifted') AS openCount,
	  (SELECT COUNT(*) FROM ideas i WHERE i.event_id = e.id AND i.status = 'gifted') AS giftedCount,
	  (SELECT COUNT(*) FROM ideas i WHERE i.event_id = e.id) AS totalCount
	FROM events e JOIN persons p ON p.id = e.person_id JOIN users o ON o.id = p.owner_id`;

type SummaryRow = Omit<EventSummary, 'yearly' | 'label'> & { yearly: number };
const toSummary = (r: SummaryRow): EventSummary => ({
	...r,
	yearly: !!r.yearly,
	label: occasionLabel(r.occasion, r.title)
});

/** All entries the user sees (or those of one person), by person name. */
export function listEvents(uid: number, opts: { personId?: number } = {}): EventSummary[] {
	const where = opts.personId ? 'AND p.id = @personId' : '';
	return (
		sqlite()
			.prepare(`${SUMMARY} WHERE ${CAN_SEE} ${where} ORDER BY p.name COLLATE NOCASE, e.id`)
			.all({ uid, personId: opts.personId ?? null }) as SummaryRow[]
	).map(toSummary);
}

export function getEvent(uid: number, id: number): EventSummary | null {
	const row = sqlite().prepare(`${SUMMARY} WHERE e.id = @id AND ${CAN_SEE}`).get({ uid, id }) as
		SummaryRow | undefined;
	return row ? toSummary(row) : null;
}

/** The user's role on the event's person, null without access. */
export function eventRole(uid: number, id: number): { role: Role; personId: number } | null {
	const row = sqlite()
		.prepare(
			`SELECT ${ROLE} AS role, p.id AS personId FROM events e JOIN persons p ON p.id = e.person_id
			 WHERE e.id = @id AND ${CAN_SEE}`
		)
		.get({ uid, id }) as { role: Role; personId: number } | undefined;
	return row ?? null;
}

function clean(input: EventInput) {
	const occasion = input.occasion in OCCASION ? input.occasion : 'anytime';
	const birthday = occasion === 'birthday';
	return {
		occasion,
		title: input.title,
		date: birthday ? null : input.date,
		yearly: birthday || input.yearly ? 1 : 0
	};
}

/**
 * Creates the entry, or returns the one the person already has for this occasion (same name), so
 * picking "Petra · Geburtstag" twice leads to the same list.
 */
export function createEvent(uid: number, personId: number, input: EventInput): number {
	requireRole(personRole(uid, personId), 'edit');
	const v = clean(input);
	const db = sqlite();
	const existing = db
		.prepare(
			`SELECT id FROM events WHERE person_id = @personId AND occasion = @occasion
			   AND coalesce(lower(title), '') = coalesce(lower(@title), '') ORDER BY id LIMIT 1`
		)
		.get({ personId, ...v }) as { id: number } | undefined;
	if (existing) return existing.id;
	const row = db
		.prepare(
			`INSERT INTO events (person_id, occasion, title, date, yearly, created_by)
			 VALUES (@personId, @occasion, @title, @date, @yearly, @uid) RETURNING id`
		)
		.get({ uid, personId, ...v }) as { id: number };
	return row.id;
}

export function updateEvent(uid: number, id: number, input: EventInput): void {
	requireRole(eventRole(uid, id)?.role, 'edit');
	sqlite()
		.prepare(
			`UPDATE events SET occasion = @occasion, title = @title, date = @date, yearly = @yearly
			 WHERE id = @id`
		)
		.run({ id, ...clean(input) });
}

/** Deletes the entry with its ideas. Returns the idea pictures to delete. */
export function deleteEvent(uid: number, id: number): string[] {
	requireRole(eventRole(uid, id)?.role, 'edit');
	const db = sqlite();
	const images = db
		.prepare('SELECT image FROM ideas WHERE event_id = ? AND image IS NOT NULL')
		.all(id) as { image: string }[];
	db.transaction(() => {
		db.prepare('DELETE FROM ideas WHERE event_id = ?').run(id);
		db.prepare('DELETE FROM events WHERE id = ?').run(id);
	})();
	return images.map((r) => r.image);
}

/** Birthdays and dated entries of all persons the user sees, within the next `horizon` days. */
export function upcoming(uid: number, horizon: number, today = new Date()): Upcoming[] {
	const db = sqlite();
	const persons = db
		.prepare(
			`SELECT p.id, p.name, p.emoji, p.photo, p.birthday,
			   (SELECT MIN(e.id) FROM events e WHERE e.person_id = p.id AND e.occasion = 'birthday') AS eventId
			 FROM persons p WHERE p.birthday IS NOT NULL AND ${CAN_SEE}`
		)
		.all({ uid }) as {
		id: number;
		name: string;
		emoji: string;
		photo: string | null;
		birthday: string;
		eventId: number | null;
	}[];
	const events = db
		.prepare(
			`SELECT e.id, e.occasion, e.title, e.date, e.yearly,
			   p.id AS personId, p.name, p.emoji, p.photo
			 FROM events e JOIN persons p ON p.id = e.person_id
			 WHERE e.date IS NOT NULL AND e.occasion <> 'birthday' AND ${CAN_SEE}`
		)
		.all({ uid }) as {
		id: number;
		occasion: string;
		title: string | null;
		date: string;
		yearly: number;
		personId: number;
		name: string;
		emoji: string;
		photo: string | null;
	}[];

	const list: Upcoming[] = [];
	for (const p of persons) {
		const next = nextDate(p.birthday, true, today);
		if (next && next.days <= horizon) {
			list.push({
				...next,
				ref: `birthday:${p.id}`,
				personId: p.id,
				eventId: p.eventId,
				personName: p.name,
				emoji: p.emoji,
				photo: p.photo,
				label: occasionLabel('birthday'),
				occasion: 'birthday'
			});
		}
	}
	for (const e of events) {
		const next = nextDate(e.date, !!e.yearly, today);
		if (next && next.days <= horizon) {
			list.push({
				...next,
				ref: `event:${e.id}`,
				personId: e.personId,
				eventId: e.id,
				personName: e.name,
				emoji: e.emoji,
				photo: e.photo,
				label: occasionLabel(e.occasion, e.title),
				occasion: e.occasion
			});
		}
	}
	return list.sort((a, b) => a.days - b.days || a.personName.localeCompare(b.personName, 'de'));
}
