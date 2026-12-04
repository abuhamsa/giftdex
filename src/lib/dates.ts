// Date helpers that run on client and server. Dates are calendar dates (no time zone math).

const BIRTHDAY = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/;

export interface NextBirthday {
	/** days until the next birthday, 0 = today */
	days: number;
	/** the age on that day, if the year is known */
	turns: number | null;
	month: number;
	day: number;
}

export function parseBirthday(value: string | null | undefined) {
	const m = value ? BIRTHDAY.exec(value) : null;
	if (!m) return null;
	const year = m[1] ? Number(m[1]) : null;
	const month = Number(m[2]);
	const day = Number(m[3]);
	if (month < 1 || month > 12 || day < 1 || day > 31) return null;
	return { year, month, day };
}

export function nextBirthday(
	value: string | null | undefined,
	today = new Date()
): NextBirthday | null {
	const b = parseBirthday(value);
	if (!b) return null;
	const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
	let year = today.getFullYear();
	// 29 February is celebrated on 28 February in other years.
	const at = (y: number) => {
		const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
		const day = b.month === 2 && b.day === 29 && !leap ? 28 : b.day;
		return Date.UTC(y, b.month - 1, day);
	};
	if (at(year) < start) year++;
	const days = Math.round((at(year) - start) / 86_400_000);
	return { days, turns: b.year ? year - b.year : null, month: b.month, day: b.day };
}

export function formatBirthday(value: string | null | undefined): string {
	const b = parseBirthday(value);
	if (!b) return '';
	const dm = `${b.day}.${b.month}.`;
	return b.year ? `${dm}${b.year}` : dm;
}

export function countdownLabel(days: number): string {
	if (days === 0) return 'heute!';
	if (days === 1) return 'morgen';
	return `in ${days} Tagen`;
}

export function todayIso(now = new Date()): string {
	const y = now.getFullYear();
	const m = String(now.getMonth() + 1).padStart(2, '0');
	const d = String(now.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function formatDate(iso: string | null | undefined): string {
	if (!iso) return '';
	const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
	return m ? `${Number(m[3])}.${Number(m[2])}.${m[1]}` : '';
}

export interface NextDate {
	/** days until then, 0 = today */
	days: number;
	/** the date of that occurrence, YYYY-MM-DD */
	due: string;
	/** yearly dates with a known year: how many years it will be (age, anniversary) */
	years: number | null;
}

/**
 * The next occurrence of a birthday or event date ("MM-DD" or "YYYY-MM-DD"). Yearly dates repeat;
 * a one-off date needs the year and is null once it has passed.
 */
export function nextDate(
	value: string | null | undefined,
	yearly = true,
	today = new Date()
): NextDate | null {
	const d = parseBirthday(value);
	if (!d) return null;
	if (yearly) {
		const b = nextBirthday(value, today)!;
		const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() + b.days);
		return { days: b.days, due: todayIso(at), years: b.turns };
	}
	if (!d.year) return null;
	const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
	const days = Math.round((Date.UTC(d.year, d.month - 1, d.day) - start) / 86_400_000);
	return days < 0 ? null : { days, due: value!, years: null };
}
