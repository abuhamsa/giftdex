import { upsertUser } from '#lib/server/auth.ts';
import { createEvent } from '#lib/server/events.ts';
import type { PersonInput } from '#lib/server/persons.ts';
import type { IdeaInput } from '#lib/server/ideas.ts';

export function user(name: string) {
	return upsertUser({ uid: `uid-${name}`, username: name.toLowerCase(), name, email: null });
}

export function personInput(name: string, extra: Partial<PersonInput> = {}): PersonInput {
	return {
		name,
		nickname: null,
		emoji: '🐱',
		photo: null,
		color: 'pink',
		birthday: null,
		interests: [],
		sizes: {},
		likes: null,
		dislikes: null,
		hasAlready: null,
		notes: null,
		...extra
	};
}

export function ideaInput(title: string, extra: Partial<IdeaInput> = {}): IdeaInput {
	return {
		title,
		description: null,
		url: null,
		site: null,
		image: null,
		priceCents: null,
		category: 'other',
		giver: null,
		...extra
	};
}

/** A dex entry (person + occasion) to collect ideas under. */
export function entry(
	uid: number,
	personId: number,
	occasion = 'anytime',
	date: string | null = null
) {
	return createEvent(uid, personId, { occasion, title: null, date, yearly: true });
}
