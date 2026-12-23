import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { message, superValidate } from 'sveltekit-superforms';
import { valibot } from 'sveltekit-superforms/adapters';
import {
	getSource,
	insertPendingCreation,
	insertSource,
	replaceBloats
} from '#lib/server/newsmix/newsmixApi';
import { cleanInvite, cleanUsername, newChannelSchema } from '#lib/newsmix/channelForm.js';
import { hasRight, requireRight } from '#lib/server/auth/viewer.js';
import { channelIndex, refreshChannels } from '#lib/server/newsmix/channels.js';
import { askedIn, lookUp } from '#lib/server/newsmix/suggestions.js';
import { fillIn, questionFor } from '#lib/newsmix/form/lookup.js';
import { logError } from '#lib/server/core/errorLog.js';

export type CreateMessage = { kind: 'created' | 'submitted' | 'exists' | 'failed' };

export const load: PageServerLoad = async (event) => {
	// Prefilled when opened from the collector bot's WebApp button after
	// forwarding a channel message, so nobody has to retype what it knows.
	const params = event.url.searchParams;
	const prefill = {
		channelId: params.get('channelId') || '',
		channelName: params.get('channelName') || '',
		username: params.get('username') || ''
	};
	// What Newsmix knows about that channel is in the first answer already.
	const question = questionFor(prefill);
	const found = question
		? await channelIndex()
				.then((index) => lookUp(index, askedIn(new URLSearchParams(question))))
				.catch((cause) => (logError('Newsmix channel lookup', cause), null))
		: null;
	const known = fillIn(prefill, new Set(), found && !found.own ? found.seen : null);
	const form = await superValidate({ ...prefill, ...known.next }, valibot(newChannelSchema), {
		errors: false
	});
	return {
		form,
		canModerate: hasRight(event, 'moderate'),
		first: found && { found, auto: [...known.auto] }
	};
};

export const actions: Actions = {
	create: async (event) => {
		const viewer = requireRight(event, 'apps');
		const form = await superValidate(event.request, valibot(newChannelSchema));
		if (!form.valid) return fail(400, { form });

		const { channelId, channelName, username, bias, invite, bloats } = form.data;
		const id = Number(channelId);
		const values = {
			channelId: id,
			channelName,
			username: cleanUsername(username),
			bias,
			invite: cleanInvite(invite)
		};

		try {
			if (await getSource(id)) {
				return message<CreateMessage>(form, { kind: 'exists' }, { status: 409 });
			}
			if (hasRight(event, 'moderate')) {
				await insertSource(values);
				await replaceBloats(id, bloats ?? []);
				refreshChannels();
				return message<CreateMessage>(form, { kind: 'created' });
			}
			await insertPendingCreation({
				...values,
				userId: viewer.id!,
				bloats: JSON.stringify(bloats ?? []),
				status: 'pending'
			});
			return message<CreateMessage>(form, { kind: 'submitted' });
		} catch (err) {
			logError('Error creating channel', err);
			return message<CreateMessage>(form, { kind: 'failed' }, { status: 500 });
		}
	}
};
