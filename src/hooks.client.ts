import type { HandleClientError } from '@sveltejs/kit/hooks';
import { updated } from '$app/state';

// An error in the browser right after a deploy is usually old code meeting new data: load the
// page anew instead of showing the error. Without a new version this does nothing (no loop).
export const handleError: HandleClientError = async ({ event }) => {
	if (await updated.check()) location.href = event.url.href;
	return { message: 'Da ist etwas schiefgelaufen' };
};
