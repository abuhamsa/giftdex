import { error, fail, redirect } from '@sveltejs/kit';
import { formValues, parseIdea } from '#lib/server/forms.ts';
import { guarded, idParam } from '#lib/server/http.ts';
import { createIdea, giverSuggestions } from '#lib/server/ideas.ts';
import { mayAttach } from '#lib/server/images.ts';
import { getPerson } from '#lib/server/persons.ts';
import { readPrefill } from '#lib/server/prefill.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals, url }) => {
	const person = getPerson(locals.user.id, idParam(params.id));
	if (!person) error(404, 'Nicht gefunden');
	return {
		person,
		prefill: readPrefill(url.searchParams),
		givers: giverSuggestions(locals.user.id, person.id)
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals }) => {
		const personId = idParam(params.id);
		const fd = await request.formData();
		const parsed = parseIdea(fd);
		if (!parsed.ok) return fail(400, { errors: parsed.errors, values: formValues(fd) });
		if (!mayAttach(locals.user.id, parsed.data.image)) parsed.data.image = null;
		guarded(() => createIdea(locals.user.id, personId, parsed.data));
		redirect(303, `/p/${personId}`);
	}
};
