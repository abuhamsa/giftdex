import { config } from '#lib/server/config.ts';
import { bookmarkletHref } from '#lib/bookmarklet.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const origin = config().origin ?? url.origin;
	return { href: bookmarkletHref(origin) };
};
