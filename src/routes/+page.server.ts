import { listPersons } from '#lib/server/persons.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	return { persons: listPersons(locals.user.id) };
};
