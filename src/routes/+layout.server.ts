import { config } from '#lib/server/config.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return {
		user: { id: locals.user.id, name: locals.user.name, username: locals.user.username },
		version: config().version
	};
};
