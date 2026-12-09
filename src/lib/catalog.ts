// Shared lists for client and server. Tailwind classes are written out in full so they get generated.

export interface Category {
	key: string;
	label: string;
	emoji: string;
	/** badge / tile colors */
	chip: string;
	tile: string;
}

/** Gift categories; on persons the same list is used as interests ("types", like in a dex). */
export const CATEGORIES: Category[] = [
	{
		key: 'books',
		label: 'Bücher',
		emoji: '📚',
		chip: 'bg-amber-200 text-amber-900',
		tile: 'bg-amber-100'
	},
	{
		key: 'games',
		label: 'Games',
		emoji: '🎮',
		chip: 'bg-violet-200 text-violet-900',
		tile: 'bg-violet-100'
	},
	{
		key: 'toys',
		label: 'Spielzeug',
		emoji: '🧸',
		chip: 'bg-orange-200 text-orange-900',
		tile: 'bg-orange-100'
	},
	{
		key: 'fashion',
		label: 'Kleidung',
		emoji: '👕',
		chip: 'bg-sky-200 text-sky-900',
		tile: 'bg-sky-100'
	},
	{
		key: 'beauty',
		label: 'Beauty',
		emoji: '💄',
		chip: 'bg-pink-200 text-pink-900',
		tile: 'bg-pink-100'
	},
	{
		key: 'food',
		label: 'Genuss',
		emoji: '🍫',
		chip: 'bg-yellow-200 text-yellow-900',
		tile: 'bg-yellow-100'
	},
	{
		key: 'garden',
		label: 'Garten',
		emoji: '🌿',
		chip: 'bg-green-200 text-green-900',
		tile: 'bg-green-100'
	},
	{
		key: 'home',
		label: 'Wohnen',
		emoji: '🏠',
		chip: 'bg-stone-200 text-stone-800',
		tile: 'bg-stone-100'
	},
	{
		key: 'creative',
		label: 'Kreativ',
		emoji: '🎨',
		chip: 'bg-fuchsia-200 text-fuchsia-900',
		tile: 'bg-fuchsia-100'
	},
	{
		key: 'tech',
		label: 'Technik',
		emoji: '💻',
		chip: 'bg-slate-200 text-slate-800',
		tile: 'bg-slate-100'
	},
	{
		key: 'tools',
		label: 'Werkzeug',
		emoji: '🔧',
		chip: 'bg-zinc-200 text-zinc-800',
		tile: 'bg-zinc-100'
	},
	{
		key: 'sport',
		label: 'Sport',
		emoji: '⚽',
		chip: 'bg-lime-200 text-lime-900',
		tile: 'bg-lime-100'
	},
	{
		key: 'experience',
		label: 'Erlebnis',
		emoji: '🎢',
		chip: 'bg-teal-200 text-teal-900',
		tile: 'bg-teal-100'
	},
	{
		key: 'travel',
		label: 'Reisen',
		emoji: '✈️',
		chip: 'bg-cyan-200 text-cyan-900',
		tile: 'bg-cyan-100'
	},
	{
		key: 'music',
		label: 'Musik',
		emoji: '🎵',
		chip: 'bg-indigo-200 text-indigo-900',
		tile: 'bg-indigo-100'
	},
	{
		key: 'jewelry',
		label: 'Schmuck',
		emoji: '💍',
		chip: 'bg-rose-200 text-rose-900',
		tile: 'bg-rose-100'
	},
	{
		key: 'animals',
		label: 'Tiere',
		emoji: '🐾',
		chip: 'bg-emerald-200 text-emerald-900',
		tile: 'bg-emerald-100'
	},
	{
		key: 'other',
		label: 'Sonstiges',
		emoji: '🎁',
		chip: 'bg-red-200 text-red-900',
		tile: 'bg-red-100'
	}
];

export interface Occasion {
	key: string;
	label: string;
	emoji: string;
}

export const OCCASIONS: Occasion[] = [
	{ key: 'birthday', label: 'Geburtstag', emoji: '🎂' },
	{ key: 'christmas', label: 'Weihnachten', emoji: '🎄' },
	{ key: 'easter', label: 'Ostern', emoji: '🐣' },
	{ key: 'valentine', label: 'Valentinstag', emoji: '💘' },
	{ key: 'anniversary', label: 'Jahrestag', emoji: '💞' },
	{ key: 'mothersday', label: 'Muttertag', emoji: '🌷' },
	{ key: 'fathersday', label: 'Vatertag', emoji: '👔' },
	{ key: 'wedding', label: 'Hochzeit', emoji: '💒' },
	{ key: 'graduation', label: 'Abschluss', emoji: '🎓' },
	{ key: 'baby', label: 'Geburt', emoji: '🍼' },
	{ key: 'thanks', label: 'Dankeschön', emoji: '🙏' },
	{ key: 'anytime', label: 'Einfach so', emoji: '✨' }
];

/** Occasions with a fixed date, filled in when such an entry is created. */
export const FIXED_DATES: Record<string, string> = { christmas: '12-24', valentine: '02-14' };

/** "🎂 Geburtstag", or the entry's own name: "💞 Hochzeitstag". */
export function occasionLabel(occasion: string, title?: string | null): string {
	const o = OCCASION[occasion] ?? OCCASION.anytime;
	return `${o.emoji} ${title || o.label}`;
}

export interface Status {
	key: 'idea' | 'reserved' | 'bought' | 'gifted';
	label: string;
	emoji: string;
	chip: string;
}

export const STATUSES: Status[] = [
	{ key: 'idea', label: 'Idee', emoji: '💡', chip: 'bg-white text-ink-700 ring-1 ring-ink-200' },
	{ key: 'reserved', label: 'Reserviert', emoji: '🔖', chip: 'bg-sky-200 text-sky-900' },
	{ key: 'bought', label: 'Gekauft', emoji: '🛍️', chip: 'bg-amber-200 text-amber-900' },
	{ key: 'gifted', label: 'Verschenkt', emoji: '🎉', chip: 'bg-mint-300 text-mint-900' }
];

/** Card colors for persons (dex entry frame). */
export const PERSON_COLORS: Record<string, { label: string; card: string; dot: string }> = {
	pink: { label: 'Rosa', card: 'from-pink-200 to-pink-100', dot: 'bg-pink-300' },
	mint: { label: 'Mint', card: 'from-emerald-200 to-emerald-100', dot: 'bg-emerald-300' },
	sky: { label: 'Himmel', card: 'from-sky-200 to-sky-100', dot: 'bg-sky-300' },
	lemon: { label: 'Zitrone', card: 'from-yellow-200 to-yellow-100', dot: 'bg-yellow-300' },
	lilac: { label: 'Flieder', card: 'from-violet-200 to-violet-100', dot: 'bg-violet-300' },
	peach: { label: 'Pfirsich', card: 'from-orange-200 to-orange-100', dot: 'bg-orange-300' }
};

export const AVATARS = [
	'🐱',
	'🐶',
	'🐰',
	'🐻',
	'🐼',
	'🦊',
	'🐸',
	'🐧',
	'🐨',
	'🐯',
	'🦄',
	'🐹',
	'🐙',
	'🦉',
	'🐢',
	'🐳',
	'🐝',
	'🦖',
	'🌸',
	'🌻',
	'⭐',
	'🍓',
	'🍄',
	'🎁'
];

const byKey = <T extends { key: string }>(list: T[]) =>
	Object.fromEntries(list.map((x) => [x.key, x])) as Record<string, T>;

export const CATEGORY = byKey(CATEGORIES);
export const OCCASION = byKey(OCCASIONS);
export const STATUS = byKey(STATUSES);

export function category(key: string | null | undefined): Category {
	return CATEGORY[key ?? 'other'] ?? CATEGORY.other;
}

export function personColor(key: string | null | undefined) {
	return PERSON_COLORS[key ?? 'pink'] ?? PERSON_COLORS.pink;
}

export function formatPrice(cents: number | null | undefined, currency = 'CHF'): string {
	if (cents == null) return '';
	const value = cents / 100;
	const str = Number.isInteger(value) ? `${value}.–` : value.toFixed(2);
	return `${currency} ${str}`;
}

export function dexNo(id: number): string {
	return `#${String(id).padStart(3, '0')}`;
}
