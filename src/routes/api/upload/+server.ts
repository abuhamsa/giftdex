import { json } from '@sveltejs/kit';
import { ImageError, MAX_UPLOAD_BYTES, storeImage } from '#lib/server/images.ts';
import type { RequestHandler } from './$types';

const MESSAGES = {
	too_large: 'Das Bild ist grösser als 5 MB.',
	not_image: 'Das ist kein Bild (JPG, PNG, WebP, GIF, HEIC).',
	broken: 'Das Bild konnte nicht gelesen werden.'
};

export const POST: RequestHandler = async ({ request, locals }) => {
	const fd = await request.formData().catch(() => null);
	const file = fd?.get('file');
	if (!(file instanceof File)) return json({ message: 'Keine Datei' }, { status: 400 });
	if (file.size > MAX_UPLOAD_BYTES) return json({ message: MESSAGES.too_large }, { status: 413 });
	try {
		const image = await storeImage(Buffer.from(await file.arrayBuffer()), locals.user.id);
		return json({ image });
	} catch (e) {
		if (e instanceof ImageError) return json({ message: MESSAGES[e.code] }, { status: 400 });
		throw e;
	}
};
