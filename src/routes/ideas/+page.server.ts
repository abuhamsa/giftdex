import { listIdeas } from '#lib/server/ideas.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	return { ideas: listIdeas(locals.user.id) };
};
