import { search } from '#lib/server/search.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url, locals }) => {
	const q = (url.searchParams.get('q') ?? '').slice(0, 200);
	return { q, hits: q.trim() ? search(locals.user.id, q) : [] };
};
