import { fail, redirect } from '@sveltejs/kit';
import { formValues, parsePerson } from '#lib/server/forms.ts';
import { createPerson } from '#lib/server/persons.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const fd = await request.formData();
		const parsed = parsePerson(fd);
		if (!parsed.ok) return fail(400, { errors: parsed.errors, values: formValues(fd) });
		const id = createPerson(locals.user.id, parsed.data);
		redirect(303, `/p/${id}`);
	}
};
