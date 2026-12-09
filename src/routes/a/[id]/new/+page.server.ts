import { error, fail, redirect } from '@sveltejs/kit';
import { getEvent } from '#lib/server/events.ts';
import { formValues, parseIdea } from '#lib/server/forms.ts';
import { guarded, idParam } from '#lib/server/http.ts';
import { createIdea, giverSuggestions } from '#lib/server/ideas.ts';
import { mayAttach } from '#lib/server/images.ts';
import { readPrefill } from '#lib/server/prefill.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals, url }) => {
	const event = getEvent(locals.user.id, idParam(params.id));
	if (!event) error(404, 'Nicht gefunden');
	return {
		event,
		prefill: readPrefill(url.searchParams),
		givers: giverSuggestions(locals.user.id, event.personId)
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals }) => {
		const eventId = idParam(params.id);
		const fd = await request.formData();
		const parsed = parseIdea(fd);
		if (!parsed.ok) return fail(400, { errors: parsed.errors, values: formValues(fd) });
		if (!mayAttach(locals.user.id, parsed.data.image)) parsed.data.image = null;
		guarded(() => createIdea(locals.user.id, eventId, parsed.data));
		redirect(303, `/a/${eventId}`);
	}
};
