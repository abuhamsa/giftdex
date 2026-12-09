import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { describe, expect, it } from 'vitest';
import { AccessError } from '#lib/server/access.ts';
import {
	createEvent,
	deleteEvent,
	getEvent,
	listEvents,
	updateEvent,
	upcoming
} from '#lib/server/events.ts';
import { parseEventForm } from '#lib/server/forms.ts';
import { createIdea, getIdea, listIdeas, moveIdea, setStatus } from '#lib/server/ideas.ts';
import { createPerson, listPersons, setLinkedUser, setShare } from '#lib/server/persons.ts';
import { search } from '#lib/server/search.ts';
import { entry, ideaInput, personInput, user } from './helpers';

const DEC1 = new Date(2026, 11, 1, 10, 0);

describe('dex entries (person + occasion)', () => {
	it('collect ideas per occasion and count them', () => {
		const jana = user('Jana');
		const petra = createPerson(jana.id, personInput('Petra', { birthday: '1980-12-10' }));
		const bday = entry(jana.id, petra, 'birthday');
		const xmas = entry(jana.id, petra, 'christmas', '12-24');
		createIdea(jana.id, bday, ideaInput('Buch'));
		const tee = createIdea(jana.id, xmas, ideaInput('Tee'));
		setStatus(jana.id, tee, 'gifted', '2025-12-24');

		const list = listEvents(jana.id);
		expect(list.map((e) => [e.label, e.date, e.openCount, e.giftedCount])).toEqual([
			['🎂 Geburtstag', '1980-12-10', 1, 0], // birthdays use the person's date
			['🎄 Weihnachten', '12-24', 0, 1]
		]);
		expect(listIdeas(jana.id, { eventId: bday }).map((i) => i.title)).toEqual(['Buch']);
		expect(getIdea(jana.id, tee)).toMatchObject({ eventId: xmas, eventOccasion: 'christmas' });
		expect(listPersons(jana.id)[0].eventCount).toBe(2);
		// one reminder for the birthday, linked to its entry
		expect(upcoming(jana.id, 30, DEC1).map((u) => [u.label, u.eventId])).toEqual([
			['🎂 Geburtstag', bday],
			['🎄 Weihnachten', xmas]
		]);
	});

	it('reuses the entry when the same occasion is picked again', () => {
		const jana = user('Jana');
		const petra = createPerson(jana.id, personInput('Petra'));
		const first = entry(jana.id, petra, 'birthday');
		expect(entry(jana.id, petra, 'birthday')).toBe(first);
		const named = createEvent(jana.id, petra, {
			occasion: 'birthday',
			title: '40. Geburtstag',
			date: '2026-12-31', // ignored: birthdays use the person's date
			yearly: false
		});
		expect(named).not.toBe(first);
		expect(getEvent(jana.id, named)).toMatchObject({ label: '🎂 40. Geburtstag', date: null });
	});

	it('follow the person: viewers add ideas but no occasions, the linked account sees nothing', () => {
		const jana = user('Jana');
		const tom = user('Tom');
		const petra = user('Petra');
		const pid = createPerson(jana.id, personInput('Petra'));
		const eid = entry(jana.id, pid, 'christmas');
		setShare(jana.id, pid, tom.id, 'view');
		setShare(jana.id, pid, petra.id, 'edit');
		setLinkedUser(jana.id, pid, petra.id);

		expect(getEvent(tom.id, eid)?.role).toBe('view');
		createIdea(tom.id, eid, ideaInput('Socken'));
		expect(() => entry(tom.id, pid, 'birthday')).toThrow(AccessError);
		expect(() =>
			updateEvent(tom.id, eid, { occasion: 'easter', title: null, date: null, yearly: true })
		).toThrow(AccessError);
		expect(() => deleteEvent(tom.id, eid)).toThrow(AccessError);

		expect(getEvent(petra.id, eid)).toBeNull();
		expect(listEvents(petra.id)).toEqual([]);
		expect(() => createIdea(petra.id, eid, ideaInput('x'))).toThrow(AccessError);
	});

	it('moves ideas to another entry, also of another person', () => {
		const jana = user('Jana');
		const tom = user('Tom');
		const petra = createPerson(jana.id, personInput('Petra'));
		const michael = createPerson(jana.id, personInput('Michael'));
		const pBday = entry(jana.id, petra, 'birthday');
		const mXmas = entry(jana.id, michael, 'christmas');
		const idea = createIdea(jana.id, pBday, ideaInput('Kaffeemühle'));
		setShare(jana.id, petra, tom.id, 'view');
		const toms = createIdea(tom.id, pBday, ideaInput('Krimi'));

		moveIdea(jana.id, idea, mXmas);
		expect(getIdea(jana.id, idea)).toMatchObject({ eventId: mXmas, personId: michael });
		// the search index follows the person: Tom no longer finds it
		expect(search(tom.id, 'kaffee')).toEqual([]);
		// Tom may move his own idea only where he can see, and not Jana's
		expect(() => moveIdea(tom.id, toms, mXmas)).toThrow(AccessError);
		const pXmas = entry(jana.id, petra, 'christmas');
		moveIdea(tom.id, toms, pXmas);
		expect(getIdea(tom.id, toms)?.eventId).toBe(pXmas);
		const janas = createIdea(jana.id, pBday, ideaInput('Kerze'));
		expect(() => moveIdea(tom.id, janas, pXmas)).toThrow(AccessError);
	});

	it('deleting an entry deletes its ideas, the person stays', () => {
		const jana = user('Jana');
		const pid = createPerson(jana.id, personInput('Petra'));
		const eid = entry(jana.id, pid, 'easter');
		const other = entry(jana.id, pid, 'birthday');
		createIdea(jana.id, eid, ideaInput('Hase', { image: 'a'.repeat(20) + '.webp' }));
		createIdea(jana.id, other, ideaInput('Buch'));
		expect(deleteEvent(jana.id, eid)).toEqual(['a'.repeat(20) + '.webp']);
		expect(listIdeas(jana.id).map((i) => i.title)).toEqual(['Buch']);
		expect(listPersons(jana.id)).toHaveLength(1);
		expect(search(jana.id, 'hase')).toEqual([]);
	});
});

describe('parseEventForm', () => {
	const fd = (v: Record<string, string>) => {
		const f = new FormData();
		for (const [k, x] of Object.entries(v)) f.set(k, x);
		return f;
	};
	it('takes a saved person or a new one with name, and the birthday for the profile', () => {
		expect(
			parseEventForm(fd({ person: '3', occasion: 'christmas', date: '2026-12-24' }), DEC1)
		).toEqual({
			ok: true,
			data: {
				person: 3,
				newName: null,
				birthday: null,
				event: { occasion: 'christmas', title: null, date: '2026-12-24', yearly: false }
			}
		});
		expect(
			parseEventForm(
				fd({
					person: 'new',
					new_name: 'Petra',
					occasion: 'birthday',
					bday_day: '12',
					bday_month: '3'
				})
			)
		).toMatchObject({ ok: true, data: { person: 'new', newName: 'Petra', birthday: '03-12' } });
		expect(parseEventForm(fd({ person: 'new', occasion: 'birthday' }))).toMatchObject({
			ok: false,
			errors: { new_name: 'Wie heisst die Person?' }
		});
		expect(parseEventForm(fd({ occasion: 'birthday' }))).toMatchObject({ ok: false });
		expect(
			parseEventForm(fd({ person: '1', occasion: 'birthday', bday_day: '31', bday_month: '2' }))
		).toMatchObject({ ok: false, errors: { birthday: 'Dieses Datum gibt es nicht.' } });
	});
});

describe('migration 0005', () => {
	it('puts every existing idea into an entry of its person and occasion', () => {
		// Migrations 0000-0004 on their own, then the data of that time, then the new migration.
		const old = fs.mkdtempSync(path.join(os.tmpdir(), 'giftdex-mig-'));
		fs.mkdirSync(path.join(old, 'meta'));
		const journal = JSON.parse(fs.readFileSync('drizzle/meta/_journal.json', 'utf8')) as {
			entries: { tag: string }[];
		};
		const before = journal.entries.slice(0, 5);
		for (const e of before) fs.copyFileSync(`drizzle/${e.tag}.sql`, path.join(old, `${e.tag}.sql`));
		fs.writeFileSync(
			path.join(old, 'meta', '_journal.json'),
			JSON.stringify({ ...journal, entries: before })
		);

		const sqlite = new Database(':memory:');
		sqlite.pragma('foreign_keys = ON');
		const db = drizzle(sqlite);
		migrate(db, { migrationsFolder: old });
		sqlite.exec(`
			INSERT INTO users (auth_uid, username, name) VALUES ('a', 'jana', 'Jana'), ('b', 'tom', 'Tom');
			INSERT INTO persons (owner_id, name, birthday) VALUES
				(1, 'Petra', '1980-03-12'), (1, 'Michael', NULL), (2, 'Zoe', NULL), (1, 'Lena', '05-01');
			INSERT INTO events (person_id, occasion, title, date, yearly) VALUES
				(2, 'christmas', NULL, '12-25', 1), (2, 'graduation', 'Matura', '2027-06-20', 0);
			INSERT INTO ideas (person_id, title, occasion) VALUES
				(1, 'Buch', 'birthday'), (1, 'Schal', NULL), (1, 'Tee', 'christmas'),
				(2, 'Velo', 'christmas'), (2, 'Uhr', 'graduation'), (2, 'Socken', NULL);
			INSERT INTO ratings (idea_id, user_id, value) VALUES (1, 2, 5);
			INSERT INTO comments (idea_id, user_id, body) VALUES (4, 2, 'super');`);
		migrate(db, { migrationsFolder: 'drizzle' });
		fs.rmSync(old, { recursive: true });

		const events = sqlite
			.prepare('SELECT person_id AS p, occasion, title, date FROM events ORDER BY person_id, id')
			.all();
		expect(events).toEqual([
			{ p: 1, occasion: 'anytime', title: null, date: null },
			{ p: 1, occasion: 'birthday', title: null, date: null },
			{ p: 1, occasion: 'christmas', title: null, date: '12-24' },
			{ p: 2, occasion: 'christmas', title: null, date: '12-25' }, // existing event kept
			{ p: 2, occasion: 'graduation', title: 'Matura', date: '2027-06-20' },
			{ p: 2, occasion: 'anytime', title: null, date: null },
			{ p: 4, occasion: 'birthday', title: null, date: null } // Lena: birthday, no ideas
		]);
		const ideas = sqlite
			.prepare(
				`SELECT i.title, e.occasion, e.person_id = i.person_id AS same FROM ideas i
				 JOIN events e ON e.id = i.event_id ORDER BY i.id`
			)
			.all();
		expect(ideas).toEqual([
			{ title: 'Buch', occasion: 'birthday', same: 1 },
			{ title: 'Schal', occasion: 'anytime', same: 1 },
			{ title: 'Tee', occasion: 'christmas', same: 1 },
			{ title: 'Velo', occasion: 'christmas', same: 1 },
			{ title: 'Uhr', occasion: 'graduation', same: 1 },
			{ title: 'Socken', occasion: 'anytime', same: 1 }
		]);
		expect(sqlite.prepare('SELECT COUNT(*) AS n FROM ratings').get()).toEqual({ n: 1 });
		expect(sqlite.prepare('SELECT COUNT(*) AS n FROM comments').get()).toEqual({ n: 1 });
		expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
		sqlite.close();
	});
});
