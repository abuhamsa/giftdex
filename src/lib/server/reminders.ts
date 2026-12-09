// Reminders before birthdays and events. In the app they show on the dex overview; users with the
// installed app and notifications on also get a push, once per occurrence, from 9 o'clock.
import { sqlite } from './db';
import { upcoming, type Upcoming } from './events';
import { log } from './log';
import { pushToUser, type PushPayload, type Sender } from './push';
import { countdownLabel } from '../dates';

export const REMIND_CHOICES = [1, 3, 7, 14, 30] as const;
const SEND_FROM_HOUR = 9;

export function remindDays(uid: number): number {
	const row = sqlite().prepare('SELECT remind_days AS d FROM users WHERE id = ?').get(uid) as
		{ d: number } | undefined;
	return row?.d ?? 7;
}

export function setRemindDays(uid: number, days: number): void {
	if (!(REMIND_CHOICES as readonly number[]).includes(days)) return;
	sqlite().prepare('UPDATE users SET remind_days = ? WHERE id = ?').run(days, uid);
}

/** Ideas of the entry (a birthday without entry has none yet). */
function ideaCounts(eventId: number | null) {
	return sqlite()
		.prepare(
			`SELECT SUM(status = 'idea') AS idea, SUM(status = 'reserved') AS reserved,
			   SUM(status = 'bought') AS bought FROM ideas WHERE event_id = ?`
		)
		.get(eventId) as { idea: number | null; reserved: number | null; bought: number | null };
}

export function reminderPayload(u: Upcoming): PushPayload {
	const c = ideaCounts(u.eventId);
	const parts = [
		c.idea && `${c.idea} ${c.idea === 1 ? 'Idee' : 'Ideen'}`,
		c.reserved && `${c.reserved} reserviert`,
		c.bought && `${c.bought} gekauft`
	].filter(Boolean);
	const what = u.occasion === 'birthday' ? `${u.label}${u.years ? ` (${u.years})` : ''}` : u.label;
	return {
		title: `${what} · ${u.personName} ${countdownLabel(u.days)}`,
		body: parts.length ? parts.join(', ') : 'Noch keine Idee: Zeit zum Sammeln!',
		url: u.eventId ? `/a/${u.eventId}` : `/p/${u.personId}`,
		tag: `${u.ref}:${u.due}`
	};
}

/** Reminders that are due for this user and were not pushed yet. */
export function dueReminders(uid: number, today = new Date()): Upcoming[] {
	const sent = sqlite().prepare(
		'SELECT 1 FROM reminders_sent WHERE user_id = ? AND ref = ? AND due = ?'
	);
	return upcoming(uid, remindDays(uid), today).filter((u) => !sent.get(uid, u.ref, u.due));
}

/** One run of the scheduler. Returns the number of reminders sent. */
export async function runReminders(now = new Date(), send?: Sender): Promise<number> {
	if (now.getHours() < SEND_FROM_HOUR) return 0;
	const db = sqlite();
	const users = db.prepare('SELECT DISTINCT user_id AS id FROM push_subscriptions').all() as {
		id: number;
	}[];
	const mark = db.prepare(
		'INSERT OR IGNORE INTO reminders_sent (user_id, ref, due) VALUES (?, ?, ?)'
	);
	const hasDevices = db.prepare('SELECT 1 FROM push_subscriptions WHERE user_id = ?');
	let count = 0;
	for (const { id } of users) {
		for (const u of dueReminders(id, now)) {
			const delivered = await pushToUser(id, reminderPayload(u), send);
			// Not delivered (push service down): try again on the next run, unless the user has no
			// devices left (all subscriptions expired).
			if (delivered || !hasDevices.get(id)) mark.run(id, u.ref, u.due);
			if (delivered) count++;
		}
	}
	if (count) log.info({ count }, 'reminders sent');
	return count;
}

export function startReminderScheduler(): void {
	const tick = () => {
		runReminders().catch((err: unknown) => log.error({ err }, 'reminders failed'));
	};
	setTimeout(tick, 30_000).unref();
	setInterval(tick, 15 * 60 * 1000).unref();
}
