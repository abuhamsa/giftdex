import { error, fail, redirect } from '@sveltejs/kit';
import { canEdit } from '#lib/server/access.ts';
import { int, str } from '#lib/server/forms.ts';
import { guarded, idParam } from '#lib/server/http.ts';
import {
	addComment,
	canEditIdea,
	deleteComment,
	deleteIdea,
	getIdea,
	listComments,
	rate,
	setFavorite,
	setStatus
} from '#lib/server/ideas.ts';
import { deleteImage } from '#lib/server/images.ts';
import type { IdeaStatus } from '#lib/server/db/schema.ts';
import type { Actions, PageServerLoad } from './$types';

const STATUSES: IdeaStatus[] = ['idea', 'reserved', 'bought', 'gifted'];

export const load: PageServerLoad = ({ params, locals }) => {
	const uid = locals.user.id;
	const idea = getIdea(uid, idParam(params.id));
	if (!idea) error(404, 'Nicht gefunden');
	return {
		idea,
		comments: listComments(uid, idea.id),
		canEdit: canEditIdea(uid, idea),
		canOverrideStatus: canEdit(idea.role)
	};
};

export const actions: Actions = {
	favorite: async ({ request, params, locals }) => {
		const on = (await request.formData()).get('on') === '1';
		guarded(() => setFavorite(locals.user.id, idParam(params.id), on));
	},
	rate: async ({ request, params, locals }) => {
		const value = int(await request.formData(), 'value') ?? -1;
		if (value < 0 || value > 5) return fail(400, { message: 'Ungültige Bewertung' });
		guarded(() => rate(locals.user.id, idParam(params.id), value));
	},
	status: async ({ request, params, locals }) => {
		const fd = await request.formData();
		const status = str(fd, 'status', 20) as IdeaStatus;
		if (!STATUSES.includes(status)) return fail(400, { message: 'Ungültiger Status' });
		const giftedOn = str(fd, 'giftedOn', 10);
		if (giftedOn && !/^\d{4}-\d{2}-\d{2}$/.test(giftedOn))
			return fail(400, { message: 'Ungültiges Datum' });
		guarded(() => setStatus(locals.user.id, idParam(params.id), status, giftedOn));
		return { celebrate: status === 'gifted' };
	},
	comment: async ({ request, params, locals }) => {
		const body = str(await request.formData(), 'body', 1000);
		if (!body) return fail(400, { message: 'Der Kommentar ist leer.' });
		guarded(() => addComment(locals.user.id, idParam(params.id), body));
	},
	deleteComment: async ({ request, locals }) => {
		const id = int(await request.formData(), 'commentId');
		if (!id) return fail(400, { message: 'Ungültig' });
		guarded(() => deleteComment(locals.user.id, id));
	},
	delete: ({ params, locals }) => {
		const id = idParam(params.id);
		const idea = getIdea(locals.user.id, id);
		const image = guarded(() => deleteIdea(locals.user.id, id));
		deleteImage(image);
		redirect(303, idea ? `/p/${idea.personId}` : '/');
	}
};
