import { error, fail, redirect } from '@sveltejs/kit';
import { canEdit } from '#lib/server/access.ts';
import { formValues, parsePerson } from '#lib/server/forms.ts';
import { guarded, idParam } from '#lib/server/http.ts';
import { deleteImage, mayAttach } from '#lib/server/images.ts';
import { deletePerson, getPerson, updatePerson } from '#lib/server/persons.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const person = getPerson(locals.user.id, idParam(params.id));
	if (!person) error(404, 'Nicht gefunden');
	if (!canEdit(person.role)) error(403, 'Keine Berechtigung');
	return { person };
};

export const actions: Actions = {
	save: async ({ request, params, locals }) => {
		const id = idParam(params.id);
		const fd = await request.formData();
		const parsed = parsePerson(fd);
		if (!parsed.ok) return fail(400, { errors: parsed.errors, values: formValues(fd) });
		const current = getPerson(locals.user.id, id);
		if (!current) error(404, 'Nicht gefunden');
		if (!mayAttach(locals.user.id, parsed.data.photo, current.photo)) {
			parsed.data.photo = current.photo;
		}
		const replaced = guarded(() => updatePerson(locals.user.id, id, parsed.data));
		deleteImage(replaced);
		redirect(303, `/p/${id}`);
	},
	delete: ({ params, locals }) => {
		const images = guarded(() => deletePerson(locals.user.id, idParam(params.id)));
		images.forEach(deleteImage);
		redirect(303, '/');
	}
};
