import { listEvents } from '#lib/server/events.ts';
import { prefillQuery, readPrefill } from '#lib/server/prefill.ts';
import type { PageServerLoad } from './$types';

// Target of the bookmarklet and the share menu: pick the entry (person and occasion), then the
// pre-filled form opens.
export const load: PageServerLoad = ({ url, locals }) => {
	const prefill = readPrefill(url.searchParams);
	return {
		prefill,
		query: prefill ? prefillQuery(prefill) : '',
		events: listEvents(locals.user.id)
	};
};
