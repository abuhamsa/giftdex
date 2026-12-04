import fs from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { parsePerson, singleGrapheme } from '#lib/server/forms.ts';
import { cleanupImages, deleteImage, imageFileFor, storeImage } from '#lib/server/images.ts';
import {
	createPerson,
	deletePerson,
	setLinkedUser,
	setShare,
	updatePerson
} from '#lib/server/persons.ts';
import { sqlite } from '#lib/server/db/index.ts';
import { personInput, user } from './helpers';

async function picture(uid: number) {
	const png = await sharp({
		create: { width: 4, height: 4, channels: 3, background: '#f00' }
	})
		.png()
		.toBuffer();
	return storeImage(png, uid);
}

function form(values: Record<string, string>) {
	const fd = new FormData();
	fd.set('name', 'Oma');
	for (const [k, v] of Object.entries(values)) fd.set(k, v);
	return fd;
}

describe('avatar choice', () => {
	it('parses list emoji, own emoji, photo and none', () => {
		const pick = (v: Record<string, string>) => {
			const r = parsePerson(form(v));
			return r.ok ? { emoji: r.data.emoji, photo: r.data.photo } : null;
		};
		expect(pick({ emoji: '🐱' })).toEqual({ emoji: '🐱', photo: null });
		expect(pick({ emoji: '💣<script>' })).toEqual({ emoji: '🎁', photo: null });
		expect(pick({ emoji: 'custom', custom_emoji: ' 👩🏽‍🦰 ' })).toEqual({ emoji: '👩🏽‍🦰', photo: null });
		expect(pick({ emoji: 'custom', custom_emoji: 'ab' })).toEqual({ emoji: '🎁', photo: null });
		expect(pick({ emoji: 'photo', photo: 'abcdefghijklmnop.webp' })).toEqual({
			emoji: '',
			photo: 'abcdefghijklmnop.webp'
		});
		expect(pick({ emoji: 'photo' })).toEqual({ emoji: '🎁', photo: null });
		expect(pick({ emoji: 'none' })).toEqual({ emoji: '', photo: null });
	});

	it('counts one grapheme only', () => {
		expect(singleGrapheme('🇨🇭')).toBe('🇨🇭');
		expect(singleGrapheme('J')).toBe('J');
		expect(singleGrapheme('🇨🇭🇨🇭')).toBeNull();
		expect(singleGrapheme('')).toBeNull();
	});
});

describe('person photo', () => {
	it('is visible to whoever sees the person, never to the person itself', async () => {
		const jana = user('Jana');
		const tom = user('Tom');
		const oma = user('Oma');
		const stranger = user('Fremd');
		const photo = await picture(jana.id);
		const id = createPerson(jana.id, personInput('Oma', { emoji: '', photo }));
		setShare(jana.id, id, tom.id, 'view');
		setShare(jana.id, id, oma.id, 'view');
		setLinkedUser(jana.id, id, oma.id);

		expect(imageFileFor(jana.id, photo)).not.toBeNull();
		expect(imageFileFor(tom.id, photo)).not.toBeNull();
		expect(imageFileFor(oma.id, photo)).toBeNull();
		expect(imageFileFor(stranger.id, photo)).toBeNull();
	});

	it('stays while used, goes when replaced or the person is deleted', async () => {
		const jana = user('Jana');
		const first = await picture(jana.id);
		const second = await picture(jana.id);
		const id = createPerson(jana.id, personInput('Oma', { emoji: '', photo: first }));

		deleteImage(first);
		expect(imageFileFor(jana.id, first)).not.toBeNull();
		sqlite().prepare(`UPDATE images SET created_at = '2000-01-01T00:00:00.000Z'`).run();
		cleanupImages();
		expect(imageFileFor(jana.id, first)).not.toBeNull();

		const replaced = updatePerson(jana.id, id, personInput('Oma', { emoji: '', photo: second }));
		expect(replaced).toBe(first);
		deleteImage(replaced);
		expect(imageFileFor(jana.id, first)).toBeNull();

		const file = imageFileFor(jana.id, second)!;
		deletePerson(jana.id, id).forEach(deleteImage);
		expect(fs.existsSync(file)).toBe(false);
	});
});
