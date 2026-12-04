import { error, fail, redirect } from '@sveltejs/kit';
import { int } from '#lib/server/forms.ts';
import { guarded, idParam } from '#lib/server/http.ts';
import {
	ShareError,
	getPerson,
	listMembers,
	listShares,
	listUsers,
	removeShare,
	setLinkedUser,
	setShare
} from '#lib/server/persons.ts';
import type { Actions, PageServerLoad } from './$types';

const MESSAGES: Record<ShareError['code'], string> = {
	self: 'Mit dir selbst musst du nicht teilen 🙂',
	linked: 'Das ist die beschenkte Person selbst: sie darf ihre Ideen nicht sehen.',
	unknown_user: 'Diese Person gibt es (noch) nicht in GiftDex.'
};

function shareAction(fn: () => void) {
	try {
		guarded(fn);
	} catch (e) {
		if (e instanceof ShareError) return fail(400, { message: MESSAGES[e.code] });
		throw e;
	}
}

export const load: PageServerLoad = ({ params, locals }) => {
	const id = idParam(params.id);
	const person = getPerson(locals.user.id, id);
	if (!person) error(404, 'Nicht gefunden');
	const isOwner = person.role === 'owner';
	return {
		person,
		members: listMembers(id),
		shares: isOwner ? listShares(id) : [],
		users: isOwner ? listUsers().filter((u) => u.id !== locals.user.id) : []
	};
};

export const actions: Actions = {
	add: async ({ request, params, locals }) => {
		const fd = await request.formData();
		const userId = int(fd, 'userId');
		const role = fd.get('role') === 'edit' ? 'edit' : 'view';
		if (!userId) return fail(400, { message: 'Bitte jemanden auswählen.' });
		return shareAction(() => setShare(locals.user.id, idParam(params.id), userId, role));
	},
	role: async ({ request, params, locals }) => {
		const fd = await request.formData();
		const userId = int(fd, 'userId');
		const role = fd.get('role') === 'edit' ? 'edit' : 'view';
		if (!userId) return fail(400, { message: 'Ungültig.' });
		return shareAction(() => setShare(locals.user.id, idParam(params.id), userId, role));
	},
	remove: async ({ request, params, locals }) => {
		const userId = int(await request.formData(), 'userId');
		if (!userId) return fail(400, { message: 'Ungültig.' });
		guarded(() => removeShare(locals.user.id, idParam(params.id), userId));
	},
	leave: ({ params, locals }) => {
		guarded(() => removeShare(locals.user.id, idParam(params.id), locals.user.id));
		redirect(303, '/');
	},
	link: async ({ request, params, locals }) => {
		const userId = int(await request.formData(), 'userId');
		return shareAction(() => setLinkedUser(locals.user.id, idParam(params.id), userId || null));
	}
};
