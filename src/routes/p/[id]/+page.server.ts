import { error } from '@sveltejs/kit';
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
		ideas: listIdeas(locals.user.id, { personId: id }),
		members: listMembers(id)
	};
};
