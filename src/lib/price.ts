/**
 * Reads a price as the user or a shop writes it and returns cents:
 * "49", "49.90", "49,90", "CHF 49.–", "1'299.90", "1.299,90", "1,299.90".
 */
export function parsePrice(raw: string | number | null | undefined): number | null {
	if (raw == null) return null;
	if (typeof raw === 'number')
		return Number.isFinite(raw) && raw >= 0 ? Math.round(raw * 100) : null;
	let s = raw.replace(/[^\d.,'’–-]/g, '').replace(/[.,]?[–-]+$/, '');
	s = s.replace(/['’]/g, '');
	if (!/\d/.test(s)) return null;
	const lastDot = s.lastIndexOf('.');
	const lastComma = s.lastIndexOf(',');
	const decimalAt = Math.max(lastDot, lastComma);
	let intPart = s;
	let fracPart = '';
	if (decimalAt >= 0) {
		const after = s.slice(decimalAt + 1);
		// "1.299" / "1,299" are thousands, "49.9" / "49,90" are decimals
		if (after.length > 0 && after.length <= 2) {
			intPart = s.slice(0, decimalAt);
			fracPart = after;
		}
	}
	intPart = intPart.replace(/[.,]/g, '');
	if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracPart)) return null;
	const cents = Number(intPart || '0') * 100 + Number(fracPart.padEnd(2, '0') || '0');
	return Number.isSafeInteger(cents) && cents <= 100_000_000 ? cents : null;
}

export function centsToInput(cents: number | null | undefined): string {
	if (cents == null) return '';
	return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}
