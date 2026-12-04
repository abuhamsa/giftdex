import fs from 'node:fs';
import { error } from '@sveltejs/kit';
import { imageFileFor } from '#lib/server/images.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, locals }) => {
	const file = imageFileFor(locals.user.id, params.name);
	if (!file) error(404, 'Nicht gefunden');
	return new Response(fs.readFileSync(file), {
		headers: {
			'Content-Type': 'image/webp',
			// Names are random and never reused, but access can change: keep it private and short.
			'Cache-Control': 'private, max-age=3600',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
