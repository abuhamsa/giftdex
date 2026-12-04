import { bookmarkletHref } from '#lib/bookmarklet.ts';
import { config } from '#lib/server/config.ts';
import { vapidKeys } from '#lib/server/push.ts';
import { REMIND_CHOICES, remindDays, setRemindDays } from '#lib/server/reminders.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url, locals }) => {
	const origin = config().origin ?? url.origin;
	return {
		origin,
		bookmarklet: bookmarkletHref(origin),
		pushKey: vapidKeys().publicKey,
		remindDays: remindDays(locals.user.id),
		remindChoices: [...REMIND_CHOICES]
	};
};

export const actions: Actions = {
	remind: async ({ request, locals }) => {
		const fd = await request.formData();
		setRemindDays(locals.user.id, Number(fd.get('days')));
		return { saved: true };
	}
};
