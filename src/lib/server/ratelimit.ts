// Simple per-user limit for endpoints that fetch third-party pages or pictures.
const recent = new Map<string, number[]>();

/** true if the call is allowed */
export function allow(key: string, max = 20, windowMs = 60_000): boolean {
	const now = Date.now();
	const times = (recent.get(key) ?? []).filter((t) => now - t < windowMs);
	if (times.length >= max) return false;
	times.push(now);
	recent.set(key, times);
	return true;
}
