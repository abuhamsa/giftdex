import { text } from '@sveltejs/kit';
import { sqlite } from '#lib/server/db/index.ts';
import type { RequestHandler } from './$types';

// Health check without details.
export const GET: RequestHandler = () => {
	try {
		sqlite().prepare('SELECT 1').get();
		return text('ok', { headers: { 'Cache-Control': 'no-store' } });
	} catch {
		return text('error', { status: 503, headers: { 'Cache-Control': 'no-store' } });
	}
};
