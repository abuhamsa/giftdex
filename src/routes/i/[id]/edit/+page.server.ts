import { error, fail, redirect } from '@sveltejs/kit';
import { listEvents } from '#lib/server/events.ts';
import { formValues, int, parseIdea } from '#lib/server/forms.ts';
import { guarded, idParam } from '#lib/server/http.ts';
import { canEditIdea, getIdea, giverSuggestions, moveIdea, updateIdea } from '#lib/server/ideas.ts';
import { deleteImage, mayAttach } from '#lib/server/images.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const idea = getIdea(locals.user.id, idParam(params.id));
	if (!idea) error(404, 'Nicht gefunden');
	if (!canEditIdea(locals.user.id, idea)) error(403, 'Keine Berechtigung');
	return {
		idea,
		givers: giverSuggestions(locals.user.id, idea.personId),
		// every entry the user sees: the idea can move there (wrong occasion or person)
		events: listEvents(locals.user.id).map((e) => ({
			id: e.id,
			personName: e.personName,
			label: e.label
		}))
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals }) => {
		const id = idParam(params.id);
		const fd = await request.formData();
		const parsed = parseIdea(fd);
		if (!parsed.ok) return fail(400, { errors: parsed.errors, values: formValues(fd) });
		const current = getIdea(locals.user.id, id);
		if (!mayAttach(locals.user.id, parsed.data.image, current?.image))
			parsed.data.image = current?.image ?? null;
		const replaced = guarded(() => updateIdea(locals.user.id, id, parsed.data));
		deleteImage(replaced);
		const eventId = int(fd, 'event');
		if (eventId) guarded(() => moveIdea(locals.user.id, id, eventId));
		redirect(303, `/i/${id}`);
	}
};
