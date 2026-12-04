// Access rules, in one place:
// - owner: everything, incl. sharing and deleting the person
// - edit:  edit the person and all ideas, add ideas
// - view:  see everything, add ideas, rate, favorite, comment, reserve / mark as bought or gifted
// - The person's own GiftDex account (persons.linked_user_id) never has access, even if shared.
import type { Role } from './db/schema';

/** SQL condition: person `p` is visible to user `@uid`. */
export const CAN_SEE = `(
	(p.owner_id = @uid OR EXISTS (SELECT 1 FROM person_shares s WHERE s.person_id = p.id AND s.user_id = @uid))
	AND (p.linked_user_id IS NULL OR p.linked_user_id <> @uid)
)`;

/** SQL expression: role of user `@uid` on person `p`. Only meaningful together with CAN_SEE. */
export const ROLE = `(CASE WHEN p.owner_id = @uid THEN 'owner'
	ELSE (SELECT s.role FROM person_shares s WHERE s.person_id = p.id AND s.user_id = @uid) END)`;

export class AccessError extends Error {
	constructor(public status: 403 | 404) {
		super(status === 404 ? 'not found' : 'forbidden');
	}
}

export function canEdit(role: Role | null | undefined): boolean {
	return role === 'owner' || role === 'edit';
}

export function requireRole(role: Role | null | undefined, need: 'view' | 'edit' | 'owner'): Role {
	if (!role) throw new AccessError(404);
	if (need === 'owner' && role !== 'owner') throw new AccessError(403);
	if (need === 'edit' && !canEdit(role)) throw new AccessError(403);
	return role;
}
