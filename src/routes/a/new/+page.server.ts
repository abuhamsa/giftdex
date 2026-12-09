import { fail, redirect } from '@sveltejs/kit';
import { canEdit } from '#lib/server/access.ts';
import { createEvent } from '#lib/server/events.ts';
import { formValues, parseEventForm, str } from '#lib/server/forms.ts';
import { guarded } from '#lib/server/http.ts';
import { createPerson, listPersons, setBirthday } from '#lib/server/persons.ts';
import { prefillQuery, readPrefill } from '#lib/server/prefill.ts';
import type { Actions, PageServerLoad } from './$types';

/** Persons the user may add occasions to. */
function choices(uid: number) {
	return listPersons(uid)
		.filter((p) => canEdit(p.role))
		.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, birthday: p.birthday }));
}

export const load: PageServerLoad = ({ url, locals }) => {
	const persons = choices(locals.user.id);
	const wanted = Number(url.searchParams.get('person'));
	const prefill = readPrefill(url.searchParams);
	return {
		persons,
		person: persons.some((p) => p.id === wanted) ? wanted : null,
		occasion: url.searchParams.get('occasion'),
		prefill: prefill ? prefillQuery(prefill) : ''
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const uid = locals.user.id;
		const fd = await request.formData();
		const parsed = parseEventForm(fd);
		if (!parsed.ok) return fail(400, { errors: parsed.errors, values: formValues(fd) });
		const { person, newName, birthday, event } = parsed.data;
		let personId: number;
		if (person === 'new') {
			personId = createPerson(uid, {
				name: newName!,
				nickname: null,
				emoji: '🎁',
				photo: null,
				color: 'pink',
				birthday,
				interests: [],
				sizes: {},
				likes: null,
				dislikes: null,
				hasAlready: null,
				notes: null
			});
		} else {
			personId = person;
			if (birthday) guarded(() => setBirthday(uid, personId, birthday));
		}
		const id = guarded(() => createEvent(uid, personId, event));
		const prefill = readPrefill(new URLSearchParams(str(fd, 'prefill', 4000) ?? ''));
		redirect(303, prefill ? `/a/${id}/new?${prefillQuery(prefill)}` : `/a/${id}`);
	}
};
