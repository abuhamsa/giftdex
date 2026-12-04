import { error, fail } from '@sveltejs/kit';
import { nextDate } from '#lib/dates.ts';
import { createEvent, deleteEvent, eventLabel, listEvents } from '#lib/server/events.ts';
import { formValues, parseEvent } from '#lib/server/forms.ts';
import { guarded, idParam } from '#lib/server/http.ts';
import { listIdeas } from '#lib/server/ideas.ts';
import { getPerson, listMembers } from '#lib/server/persons.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const id = idParam(params.id);
	const person = getPerson(locals.user.id, id);
	if (!person) error(404, 'Nicht gefunden');
	const events = listEvents(locals.user.id, id)
		.map((e) => ({ ...e, label: eventLabel(e), next: nextDate(e.date, e.yearly) }))
		.sort((a, b) => (a.next?.days ?? 1e6) - (b.next?.days ?? 1e6));
	return {
		person,
		events,
		ideas: listIdeas(locals.user.id, { personId: id }),
		members: listMembers(id)
	};
};

export const actions: Actions = {
	addEvent: async ({ request, params, locals }) => {
		const fd = await request.formData();
		const parsed = parseEvent(fd);
		if (!parsed.ok) return fail(400, { eventErrors: parsed.errors, eventValues: formValues(fd) });
		guarded(() => createEvent(locals.user.id, idParam(params.id), parsed.data));
		return { eventAdded: true };
	},
	deleteEvent: async ({ request, locals }) => {
		const fd = await request.formData();
		guarded(() => deleteEvent(locals.user.id, Number(fd.get('eventId'))));
	}
};
