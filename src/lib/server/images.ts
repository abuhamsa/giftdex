// Images (uploads and link previews): type checked by magic bytes, re-encoded with sharp (drops EXIF),
// max. 5 MB, stored outside the web root and served only through /img/<name> with an access check.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { CAN_SEE } from './access';
import { config } from './config';
import { sqlite } from './db';
import { log } from './log';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const MAGIC: Array<{ type: string; test: (b: Buffer) => boolean }> = [
	{ type: 'jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
	{
		type: 'png',
		test: (b) =>
			b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
	},
	{ type: 'gif', test: (b) => b.subarray(0, 4).toString('ascii') === 'GIF8' },
	{
		type: 'webp',
		test: (b) =>
			b.subarray(0, 4).toString('ascii') === 'RIFF' &&
			b.subarray(8, 12).toString('ascii') === 'WEBP'
	},
	{
		type: 'avif/heic',
		test: (b) => /^ftyp(avif|heic|heix|mif1|msf1)/.test(b.subarray(4, 12).toString('ascii'))
	}
];

export function sniffImage(buf: Buffer): string | null {
	return MAGIC.find((m) => m.test(buf))?.type ?? null;
}

export class ImageError extends Error {
	constructor(public code: 'too_large' | 'not_image' | 'broken') {
		super(code);
	}
}

/** Stores an image as WebP (max. 800 px). Returns the stored name (not a path). */
export async function storeImage(buf: Buffer, uid: number | null): Promise<string> {
	if (buf.length > MAX_UPLOAD_BYTES) throw new ImageError('too_large');
	if (!sniffImage(buf)) throw new ImageError('not_image');
	let out: Buffer;
	try {
		out = await sharp(buf, { limitInputPixels: 40_000_000 })
			.rotate()
			.resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true })
			.webp({ quality: 80 })
			.toBuffer();
	} catch {
		throw new ImageError('broken');
	}
	const name = `${randomBytes(16).toString('base64url')}.webp`;
	const dir = config().imagesDir;
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, name), out);
	sqlite().prepare('INSERT INTO images (name, uploaded_by) VALUES (?, ?)').run(name, uid);
	return name;
}

const NAME = /^[A-Za-z0-9_-]{16,64}\.webp$/;

export function isImageName(name: string | null | undefined): name is string {
	return !!name && NAME.test(name);
}

/** The file path if the user may see the image: own upload, or used by an idea or as the picture of
 * a person they can see. */
export function imageFileFor(uid: number, name: string): string | null {
	if (!isImageName(name)) return null;
	const allowed = sqlite()
		.prepare(
			`SELECT 1 FROM images WHERE name = @name AND uploaded_by = @uid
			 UNION ALL
			 SELECT 1 FROM ideas i JOIN persons p ON p.id = i.person_id WHERE i.image = @name AND ${CAN_SEE}
			 UNION ALL
			 SELECT 1 FROM persons p WHERE p.photo = @name AND ${CAN_SEE}
			 LIMIT 1`
		)
		.get({ uid, name });
	if (!allowed) return null;
	const file = path.join(config().imagesDir, name);
	return fs.existsSync(file) ? file : null;
}

/** An image the user may attach to an idea: their own upload, or already on that idea. */
export function mayAttach(
	uid: number,
	name: string | null,
	currentImage: string | null = null
): boolean {
	if (!name) return true;
	if (!isImageName(name)) return false;
	if (name === currentImage) return true;
	return !!sqlite()
		.prepare('SELECT 1 FROM images WHERE name = ? AND uploaded_by = ?')
		.get(name, uid);
}

const IN_USE = `EXISTS (SELECT 1 FROM ideas WHERE ideas.image = images.name)
	OR EXISTS (SELECT 1 FROM persons WHERE persons.photo = images.name)`;

/** Deletes an image file, unless an idea or a person still uses it. */
export function deleteImage(name: string | null | undefined): void {
	if (!isImageName(name)) return;
	if (sqlite().prepare(`SELECT 1 FROM images WHERE name = ? AND (${IN_USE})`).get(name)) return;
	sqlite().prepare('DELETE FROM images WHERE name = ?').run(name);
	fs.rmSync(path.join(config().imagesDir, name), { force: true });
}

/** Removes unused images older than a day (abandoned forms, replaced pictures). */
export function cleanupImages(): number {
	const rows = sqlite()
		.prepare(
			`SELECT name FROM images
			 WHERE created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day')
			   AND NOT (${IN_USE})`
		)
		.all() as { name: string }[];
	for (const r of rows) deleteImage(r.name);
	if (rows.length) log.info({ count: rows.length }, 'unused images removed');
	return rows.length;
}
