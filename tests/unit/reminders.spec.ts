import { describe, expect, it } from 'vitest';
import { AccessError } from '#lib/server/access.ts';
import { nextDate } from '#lib/dates.ts';
import { createEvent, deleteEvent, listEvents, upcoming } from '#lib/server/events.ts';
import { parseEvent } from '#lib/server/forms.ts';
import { createPerson, setLinkedUser, setShare } from '#lib/server/persons.ts';
import { saveSubscription, vapidKeys, type PushPayload, type Sender } from '#lib/server/push.ts';
import { dueReminders, runReminders, setRemindDays } from '#lib/server/reminders.ts';
import { sqlite } from '#lib/server/db/index.ts';
import { createIdea } from '#lib/server/ideas.ts';
import { entry, ideaInput, personInput, user } from './helpers';

// 1 December 2026, 10:00 local time
const DEC1 = new Date(2026, 11, 1, 10, 0);

function recorder(fail?: (endpoint: string) => number | undefined) {
	const sent: { endpoint: string; payload: PushPayload }[] = [];
	const send: Sender = (s, payload) => {
		const status = fail?.(s.endpoint);
		if (status) return Promise.reject(Object.assign(new Error('push'), { statusCode: status }));
		sent.push({ endpoint: s.endpoint, payload });
		return Promise.resolve();
	};
	return { sent, send };
}

const sub = (n: string) => ({
	endpoint: `https://push.example/${n}`,
	keys: { p256dh: 'p', auth: 'a' }
});

describe('nextDate', () => {
	it('repeats yearly dates and drops past one-off dates', () => {
		expect(nextDate('12-24', true, DEC1)).toEqual({ days: 23, due: '2026-12-24', years: null });
		expect(nextDate('1990-11-30', true, DEC1)).toMatchObject({
			days: 364,
			due: '2027-11-30',
			years: 37
		});
		expect(nextDate('2026-12-05', false, DEC1)).toEqual({
			days: 4,
			due: '2026-12-05',
			years: null
		});
		expect(nextDate('2026-11-30', false, DEC1)).toBeNull();
		expect(nextDate('12-05', false, DEC1)).toBeNull();
	});
});

describe('parseEvent', () => {
	const fd = (v: Record<string, string>) => {
		const f = new FormData();
		for (const [k, x] of Object.entries(v)) f.set(k, x);
		return f;
	};
	it('keeps month and day for yearly events, the full date for one-off ones', () => {
		expect(
			parseEvent(fd({ occasion: 'christmas', date: '2026-12-24', yearly: 'on' }), DEC1)
		).toEqual({
			ok: true,
			data: { occasion: 'christmas', title: null, date: '12-24', yearly: true }
		});
		expect(
			parseEvent(fd({ occasion: 'graduation', title: 'Matura', date: '2027-06-20' }), DEC1)
		).toMatchObject({
			ok: true,
			data: { date: '2027-06-20', yearly: false, title: 'Matura' }
		});
		expect(parseEvent(fd({ date: '2026-11-01' }), DEC1)).toMatchObject({ ok: false });
		// the date is optional; birthdays never have one (it is on the person)
		expect(parseEvent(fd({ occasion: 'anniversary', yearly: 'on' }), DEC1)).toEqual({
			ok: true,
			data: { occasion: 'anniversary', title: null, date: null, yearly: true }
		});
		expect(parseEvent(fd({ occasion: 'birthday', date: '2026-12-24' }), DEC1)).toEqual({
			ok: true,
			data: { occasion: 'birthday', title: null, date: null, yearly: true }
		});
		expect(parseEvent(fd({ date: '2026-02-30', yearly: 'on' }), DEC1)).toMatchObject({ ok: false });
		expect(
			parseEvent(fd({ occasion: '<x>', date: '2026-12-31', yearly: 'on' }), DEC1)
		).toMatchObject({
			data: { occasion: 'anytime' }
		});
	});
});

describe('events', () => {
	it('follow the access of the person', () => {
		const jana = user('Jana');
		const tom = user('Tom');
		const mama = user('Mama');
		const id = createPerson(jana.id, personInput('Mama', { birthday: '1962-12-10' }));
		setShare(jana.id, id, tom.id, 'view');
		setShare(jana.id, id, mama.id, 'edit');
		setLinkedUser(jana.id, id, mama.id);
		const ev = createEvent(jana.id, id, {
			occasion: 'christmas',
			title: null,
			date: '12-24',
			yearly: true
		});

		expect(listEvents(tom.id, { personId: id })).toHaveLength(1);
		expect(() =>
			createEvent(tom.id, id, { occasion: 'anytime', title: null, date: '01-01', yearly: true })
		).toThrow(AccessError);
		expect(() => deleteEvent(tom.id, ev)).toThrow(AccessError);
		// surprise protection: Mama sees neither her birthday nor Christmas for herself
		expect(listEvents(mama.id, { personId: id })).toHaveLength(0);
		expect(upcoming(mama.id, 60, DEC1)).toHaveLength(0);
		expect(upcoming(tom.id, 60, DEC1).map((u) => [u.label, u.days])).toEqual([
			['🎂 Geburtstag', 9],
			['🎄 Weihnachten', 23]
		]);
		deleteEvent(jana.id, ev);
		expect(listEvents(jana.id, { personId: id })).toHaveLength(0);
	});
});

describe('reminders', () => {
	it('push once per occurrence within the lead time, from 9 in the morning', async () => {
		const jana = user('Jana');
		const id = createPerson(jana.id, personInput('Mama', { birthday: '1962-12-05' }));
		const xmas = entry(jana.id, id, 'christmas', '12-24');
		createIdea(jana.id, xmas, ideaInput('Schal'));
		saveSubscription(jana.id, sub('jana-phone'));
		const { sent, send } = recorder();

		expect(await runReminders(new Date(2026, 11, 1, 8, 59), send)).toBe(0);
		expect(await runReminders(DEC1, send)).toBe(1);
		expect(sent[0].payload).toMatchObject({
			title: '🎂 Geburtstag (64) · Mama in 4 Tagen',
			body: 'Noch keine Idee: Zeit zum Sammeln!',
			url: `/p/${id}`
		});
		expect(await runReminders(DEC1, send)).toBe(0);

		setRemindDays(jana.id, 30);
		expect(dueReminders(jana.id, DEC1).map((u) => u.label)).toEqual(['🎄 Weihnachten']);
		expect(await runReminders(DEC1, send)).toBe(1);
		expect(sent).toHaveLength(2);
		// the entry's own ideas, and it opens the entry
		expect(sent[1].payload).toMatchObject({ body: '1 Idee', url: `/a/${xmas}` });
	});

	it('never reaches the linked person and drops expired devices', async () => {
		const jana = user('Jana');
		const mama = user('Mama');
		const id = createPerson(jana.id, personInput('Mama', { birthday: '12-03' }));
		setShare(jana.id, id, mama.id, 'view');
		setLinkedUser(jana.id, id, mama.id);
		saveSubscription(mama.id, sub('mama'));
		saveSubscription(jana.id, sub('jana-old'));
		saveSubscription(jana.id, sub('jana-new'));
		const { sent, send } = recorder((e) => (e.endsWith('jana-old') ? 410 : undefined));

		expect(await runReminders(DEC1, send)).toBe(1);
		expect(sent.map((s) => s.endpoint)).toEqual(['https://push.example/jana-new']);
		const left = sqlite().prepare('SELECT endpoint FROM push_subscriptions ORDER BY id').all();
		expect(left).toEqual([
			{ endpoint: 'https://push.example/mama' },
			{ endpoint: 'https://push.example/jana-new' }
		]);
	});

	it('retries when the push service is down', async () => {
		const jana = user('Jana');
		createPerson(jana.id, personInput('Papa', { birthday: '12-02' }));
		saveSubscription(jana.id, sub('jana'));
		expect(await runReminders(DEC1, recorder(() => 503).send)).toBe(0);
		expect(await runReminders(DEC1, recorder().send)).toBe(1);
	});

	it('keeps the push keys', () => {
		expect(vapidKeys().publicKey).toBe(vapidKeys().publicKey);
		const row = sqlite().prepare(`SELECT value FROM settings WHERE name = 'vapid'`).get();
		expect(row).toBeTruthy();
	});
});
