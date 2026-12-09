import { error } from '@sveltejs/kit';
import { getEvent } from '#lib/server/events.ts';
import { idParam } from '#lib/server/http.ts';
import { listIdeas } from '#lib/server/ideas.ts';
import { listMembers } from '#lib/server/persons.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const id = idParam(params.id);
	const event = getEvent(locals.user.id, id);
	if (!event) error(404, 'Nicht gefunden');
	return {
		event,
		ideas: listIdeas(locals.user.id, { eventId: id }),
		members: listMembers(event.personId)
	};
};
