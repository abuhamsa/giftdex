// Reads and checks form input. Returns either clean data or field errors (German, for display).
import { AVATARS, CATEGORY, OCCASION, PERSON_COLORS } from '../catalog';
import { parseBirthday, todayIso } from '../dates';
import { parsePrice } from '../price';
import type { PersonSizes } from './db/schema';
import type { EventInput } from './events';
import type { IdeaInput } from './ideas';
import { normalizeLink } from './links/tracking';
import type { PersonInput } from './persons';

export type Errors = Record<string, string>;
export type Parsed<T> = { ok: true; data: T } | { ok: false; errors: Errors };

export function str(fd: FormData, key: string, max: number): string | null {
	const v = fd.get(key);
	if (typeof v !== 'string') return null;
	const t = v.replace(/\r\n/g, '\n').trim();
	return t ? t.slice(0, max) : null;
}

export function int(fd: FormData, key: string): number | null {
	const v = str(fd, key, 20);
	if (!v || !/^-?\d+$/.test(v)) return null;
	return Number(v);
}

/** The birthday fields (bday_day, bday_month, bday_year); "MM-DD", "YYYY-MM-DD" or null. */
export function birthdayFrom(fd: FormData, errors: Errors): string | null {
	const day = int(fd, 'bday_day');
	const month = int(fd, 'bday_month');
	const year = int(fd, 'bday_year');
	if (!day && !month && !year) return null;
	if (!day || !month) {
		errors.birthday = 'Bitte Tag und Monat angeben (das Jahr ist freiwillig).';
		return null;
	}
	const thisYear = new Date().getFullYear();
	if (year !== null && (year < 1900 || year > thisYear)) {
		errors.birthday = 'Das Jahr sieht nicht richtig aus.';
		return null;
	}
	const mmdd = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
	const value = year ? `${year}-${mmdd}` : mmdd;
	const check = new Date(Date.UTC(year ?? 2000, month - 1, day));
	if (!parseBirthday(value) || check.getUTCDate() !== day) {
		errors.birthday = 'Dieses Datum gibt es nicht.';
		return null;
	}
	return value;
}

/** One user-perceived character (emoji with skin tone or ZWJ sequence included), or null. */
export function singleGrapheme(value: string | null): string | null {
	const v = value?.trim();
	if (!v) return null;
	const parts = [...new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(v)];
	return parts.length === 1 && v.length <= 16 ? v : null;
}

/**
 * The avatar field: an emoji from the list, "custom" (own emoji in custom_emoji), "photo" (uploaded
 * picture in photo) or "none". The route still checks that the picture may be attached.
 */
function avatarFrom(fd: FormData): { emoji: string; photo: string | null } {
	const choice = str(fd, 'emoji', 16);
	if (choice === 'none') return { emoji: '', photo: null };
	if (choice === 'photo') {
		const photo = str(fd, 'photo', 100);
		return photo ? { emoji: '', photo } : { emoji: '🎁', photo: null };
	}
	if (choice === 'custom')
		return { emoji: singleGrapheme(str(fd, 'custom_emoji', 32)) ?? '🎁', photo: null };
	return { emoji: choice && AVATARS.includes(choice) ? choice : '🎁', photo: null };
}

export function parsePerson(fd: FormData): Parsed<PersonInput> {
	const errors: Errors = {};
	const name = str(fd, 'name', 60);
	if (!name) errors.name = 'Wie heisst die Person?';
	const avatar = avatarFrom(fd);
	const color = str(fd, 'color', 20);
	const sizes: PersonSizes = {};
	for (const k of ['top', 'bottom', 'shoes', 'ring', 'other'] as const) {
		const v = str(fd, `size_${k}`, 60);
		if (v) sizes[k] = v;
	}
	const birthday = birthdayFrom(fd, errors);
	if (Object.keys(errors).length) return { ok: false, errors };
	return {
		ok: true,
		data: {
			name: name!,
			nickname: str(fd, 'nickname', 60),
			...avatar,
			color: color && color in PERSON_COLORS ? color : 'pink',
			birthday,
			interests: fd
				.getAll('interests')
				.filter((v): v is string => typeof v === 'string' && v in CATEGORY),
			sizes,
			likes: str(fd, 'likes', 1000),
			dislikes: str(fd, 'dislikes', 1000),
			hasAlready: str(fd, 'hasAlready', 1000),
			notes: str(fd, 'notes', 2000)
		}
	};
}

export function parseIdea(fd: FormData): Parsed<IdeaInput> {
	const errors: Errors = {};
	const title = str(fd, 'title', 200);
	if (!title) errors.title = 'Was ist die Idee?';
	const rawUrl = str(fd, 'url', 2000);
	const url = normalizeLink(rawUrl, true);
	if (rawUrl && !url) errors.url = 'Das ist kein gültiger Link.';
	const rawPrice = str(fd, 'price', 30);
	const priceCents = rawPrice ? parsePrice(rawPrice) : null;
	if (rawPrice && priceCents === null) errors.price = 'Bitte einen Preis wie 49.90 eingeben.';
	const category = str(fd, 'category', 30);
	if (Object.keys(errors).length) return { ok: false, errors };
	let site: string | null = null;
	if (url) site = new URL(url).hostname.replace(/^www\./, '');
	return {
		ok: true,
		data: {
			title: title!,
			description: str(fd, 'description', 2000),
			url,
			site,
			image: str(fd, 'image', 80),
			priceCents,
			category: category && category in CATEGORY ? category : 'other',
			giver: str(fd, 'giver', 60)
		}
	};
}

/** Form values to send back after an error, so nothing typed gets lost. */
export function formValues(fd: FormData): Record<string, string | string[]> {
	const out: Record<string, string | string[]> = {};
	for (const key of new Set(fd.keys())) {
		const all = fd.getAll(key).filter((v): v is string => typeof v === 'string');
		out[key] = all.length > 1 || key === 'interests' ? all : (all[0] ?? '');
	}
	return out;
}

/**
 * An occasion of a person: kind, optional name, and an optional date from <input type="date">,
 * yearly or once. Birthdays have no date here: theirs is on the person.
 */
export function parseEvent(fd: FormData, today = new Date()): Parsed<EventInput> {
	const errors: Errors = {};
	const raw = str(fd, 'occasion', 30);
	const occasion = raw && raw in OCCASION ? raw : 'anytime';
	const title = str(fd, 'title', 60);
	if (occasion === 'birthday') {
		return { ok: true, data: { occasion, title, date: null, yearly: true } };
	}
	const yearly = fd.get('yearly') === 'on';
	const value = str(fd, 'date', 10);
	if (!value) return { ok: true, data: { occasion, title, date: null, yearly } };
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	const check = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
	if (!m || !check || check.getUTCDate() !== Number(m[3])) {
		errors.date = 'Dieses Datum gibt es nicht.';
		return { ok: false, errors };
	}
	// Yearly dates keep only month and day (the year in the picker is just where it started).
	const date = yearly ? `${m[2]}-${m[3]}` : value;
	if (!yearly && value < todayIso(today)) {
		errors.date = 'Das Datum liegt in der Vergangenheit.';
		return { ok: false, errors };
	}
	return { ok: true, data: { occasion, title, date, yearly } };
}

export interface EventFormData {
	/** a saved person, or "new" with newName */
	person: number | 'new';
	newName: string | null;
	/** birthday entries: the birthday for the person's profile, if typed in */
	birthday: string | null;
	event: EventInput;
}

/** The form of a dex entry: person (saved or new) plus occasion. */
export function parseEventForm(fd: FormData, today = new Date()): Parsed<EventFormData> {
	const errors: Errors = {};
	const person = str(fd, 'person', 20) === 'new' ? 'new' : int(fd, 'person');
	if (person === null) errors.person = 'Bitte eine Person wählen.';
	const newName = person === 'new' ? str(fd, 'new_name', 60) : null;
	if (person === 'new' && !newName) errors.new_name = 'Wie heisst die Person?';
	const event = parseEvent(fd, today);
	if (!event.ok) Object.assign(errors, event.errors);
	const birthday = event.ok && event.data.occasion === 'birthday' ? birthdayFrom(fd, errors) : null;
	if (Object.keys(errors).length || !event.ok) return { ok: false, errors };
	return { ok: true, data: { person: person!, newName, birthday, event: event.data } };
}
