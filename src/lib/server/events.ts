// Dates of a person: the birthday (on the person) and further events. Seen by whoever sees the
// person (CAN_SEE), so the linked account never learns about its own surprise dates.
import { CAN_SEE, ROLE, requireRole } from './access';
import { sqlite } from './db';
import type { Role } from './db/schema';
import { OCCASION } from '../catalog';
import { nextDate, type NextDate } from '../dates';

export interface EventEntry {
	id: number;
	personId: number;
	occasion: string;
	title: string | null;
	date: string;
	yearly: boolean;
}

export interface EventInput {
	occasion: string;
	title: string | null;
	date: string;
	yearly: boolean;
}

export interface Upcoming extends NextDate {
	/** "birthday:<person id>" or "event:<event id>" */
	ref: string;
	personId: number;
	personName: string;
	emoji: string;
	photo: string | null;
	/** e.g. "🎂 Geburtstag", "🎄 Weihnachten", "💞 Hochzeitstag" */
	label: string;
	occasion: string;
}

function personRoleFor(uid: number, personId: number): Role | null {
	const row = sqlite()
		.prepare(`SELECT ${ROLE} AS role FROM persons p WHERE p.id = @personId AND ${CAN_SEE}`)
		.get({ uid, personId }) as { role: Role } | undefined;
	return row?.role ?? null;
}

type Row = Omit<EventEntry, 'yearly'> & { yearly: number };
const toEntry = (r: Row): EventEntry => ({ ...r, yearly: !!r.yearly });

export function listEvents(uid: number, personId: number): EventEntry[] {
	return (
		sqlite()
			.prepare(
				`SELECT e.id, e.person_id AS personId, e.occasion, e.title, e.date, e.yearly
				 FROM events e JOIN persons p ON p.id = e.person_id
				 WHERE e.person_id = @personId AND ${CAN_SEE}`
			)
			.all({ uid, personId }) as Row[]
	).map(toEntry);
}

export function createEvent(uid: number, personId: number, input: EventInput): number {
	requireRole(personRoleFor(uid, personId), 'edit');
	const row = sqlite()
		.prepare(
			`INSERT INTO events (person_id, occasion, title, date, yearly, created_by)
			 VALUES (@personId, @occasion, @title, @date, @yearly, @uid) RETURNING id`
		)
		.get({
			uid,
			personId,
			occasion: input.occasion in OCCASION ? input.occasion : 'anytime',
			title: input.title,
			date: input.date,
			yearly: input.yearly ? 1 : 0
		}) as { id: number };
	return row.id;
}

export function deleteEvent(uid: number, id: number): void {
	const row = sqlite().prepare('SELECT person_id AS personId FROM events WHERE id = ?').get(id) as
		{ personId: number } | undefined;
	requireRole(row ? personRoleFor(uid, row.personId) : null, 'edit');
	sqlite().prepare('DELETE FROM events WHERE id = ?').run(id);
}

export function eventLabel(e: { occasion: string; title: string | null }): string {
	const o = OCCASION[e.occasion] ?? OCCASION.anytime;
	return `${o.emoji} ${e.title || o.label}`;
}

/** Birthdays and events of all persons the user sees, within the next `horizon` days. */
export function upcoming(uid: number, horizon: number, today = new Date()): Upcoming[] {
	const db = sqlite();
	const persons = db
		.prepare(
			`SELECT p.id, p.name, p.emoji, p.photo, p.birthday FROM persons p
			 WHERE p.birthday IS NOT NULL AND ${CAN_SEE}`
		)
		.all({ uid }) as {
		id: number;
		name: string;
		emoji: string;
		photo: string | null;
		birthday: string;
	}[];
	const events = db
		.prepare(
			`SELECT e.id, e.occasion, e.title, e.date, e.yearly,
			   p.id AS personId, p.name, p.emoji, p.photo
			 FROM events e JOIN persons p ON p.id = e.person_id WHERE ${CAN_SEE}`
		)
		.all({ uid }) as (Row & { name: string; emoji: string; photo: string | null })[];

	const list: Upcoming[] = [];
	for (const p of persons) {
		const next = nextDate(p.birthday, true, today);
		if (next && next.days <= horizon) {
			list.push({
				...next,
				ref: `birthday:${p.id}`,
				personId: p.id,
				personName: p.name,
				emoji: p.emoji,
				photo: p.photo,
				label: '🎂 Geburtstag',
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
				personName: e.name,
				emoji: e.emoji,
				photo: e.photo,
				label: eventLabel(e),
				occasion: e.occasion
			});
		}
	}
	return list.sort((a, b) => a.days - b.days || a.personName.localeCompare(b.personName, 'de'));
}
