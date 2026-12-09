import { listEvents, upcoming } from '#lib/server/events.ts';
import { listPersons } from '#lib/server/persons.ts';
import { remindDays } from '#lib/server/reminders.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	const days = remindDays(locals.user.id);
	return {
		events: listEvents(locals.user.id),
		persons: listPersons(locals.user.id),
		upcoming: upcoming(locals.user.id, Math.max(45, days)).slice(0, 8),
		remindDays: days
	};
};
