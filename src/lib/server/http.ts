import { error } from '@sveltejs/kit';
import { AccessError } from './access';

/** Runs domain code and turns access errors into HTTP errors (404 / 403). */
export function guarded<T>(fn: () => T): T {
	try {
		return fn();
	} catch (e) {
		if (e instanceof AccessError)
			error(e.status, e.status === 404 ? 'Nicht gefunden' : 'Keine Berechtigung');
		throw e;
	}
}

export function idParam(raw: string): number {
	if (!/^\d{1,10}$/.test(raw)) error(404, 'Nicht gefunden');
	return Number(raw);
}
