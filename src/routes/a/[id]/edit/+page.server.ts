import { error, fail, redirect } from '@sveltejs/kit';
import { canEdit } from '#lib/server/access.ts';
import { deleteEvent, getEvent, updateEvent } from '#lib/server/events.ts';
import { formValues, parseEventForm } from '#lib/server/forms.ts';
import { guarded, idParam } from '#lib/server/http.ts';
import { deleteImage } from '#lib/server/images.ts';
import { getPerson, setBirthday } from '#lib/server/persons.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const event = getEvent(locals.user.id, idParam(params.id));
	if (!event) error(404, 'Nicht gefunden');
	if (!canEdit(event.role)) error(403, 'Keine Berechtigung');
	const person = getPerson(locals.user.id, event.personId)!;
	return {
		event,
		// the entry's own date: birthdays have none, they use the person's
		ownDate: event.occasion === 'birthday' ? null : event.date,
		person: { id: person.id, name: person.name, emoji: person.emoji, birthday: person.birthday }
	};
};

export const actions: Actions = {
	save: async ({ request, params, locals }) => {
		const uid = locals.user.id;
		const id = idParam(params.id);
		const event = getEvent(uid, id);
		if (!event) error(404, 'Nicht gefunden');
		const fd = await request.formData();
		fd.set('person', String(event.personId));
		const parsed = parseEventForm(fd);
		if (!parsed.ok) return fail(400, { errors: parsed.errors, values: formValues(fd) });
		const { birthday } = parsed.data;
		if (birthday) guarded(() => setBirthday(uid, event.personId, birthday));
		guarded(() => updateEvent(uid, id, parsed.data.event));
		redirect(303, `/a/${id}`);
	},
	delete: ({ params, locals }) => {
		const id = idParam(params.id);
		const event = getEvent(locals.user.id, id);
		const images = guarded(() => deleteEvent(locals.user.id, id));
		images.forEach(deleteImage);
		redirect(303, event ? `/p/${event.personId}` : '/');
	}
};
