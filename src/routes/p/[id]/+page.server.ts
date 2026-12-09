import { error } from '@sveltejs/kit';
import { listEvents } from '#lib/server/events.ts';
import { idParam } from '#lib/server/http.ts';
import { listIdeas } from '#lib/server/ideas.ts';
import { getPerson, listMembers } from '#lib/server/persons.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const id = idParam(params.id);
	const person = getPerson(locals.user.id, id);
	if (!person) error(404, 'Nicht gefunden');
	return {
		person,
		events: listEvents(locals.user.id, { personId: id }),
		gifted: listIdeas(locals.user.id, { personId: id }).filter((i) => i.status === 'gifted'),
		members: listMembers(id)
	};
};
