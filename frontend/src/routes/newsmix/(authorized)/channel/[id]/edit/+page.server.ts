import { error, fail, isRedirect, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { message, superValidate } from 'sveltekit-superforms';
import { valibot } from 'sveltekit-superforms/adapters';
import {
	getBloats,
	getPendingEditForUser,
	getSource,
	insertFile,
	insertPendingEdit,
	listDestinations,
	replaceBloats,
	updatePendingEdit,
	updateSource
} from '#lib/server/newsmix/newsmixApi';
import { deleteFileFromStorage, uploadImageWithPreset } from '#lib/server/newsmix/backblaze';
import {
	cleanInvite,
	cleanUsername,
	editChannelSchema,
	nextAvatar
} from '#lib/newsmix/channelForm.js';
import { hasRight, requireRight } from '#lib/server/auth/viewer.js';
import {
	avatarUrls,
	channelIndex,
	refreshChannels,
	summarise
} from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

export type EditMessage = { kind: 'upload-failed' | 'failed' };

function channelIdOf(raw: string): number {
	const id = Number(raw);
	if (!/^-?\d+$/.test(raw) || !Number.isSafeInteger(id)) error(404, 'Channel not found');
	return id;
}

function parseBloats(json: string | null | undefined): string[] {
	try {
		const value = JSON.parse(json ?? '[]');
		return Array.isArray(value) ? value.map(String) : [];
	} catch {
		return [];
	}
}

/** Answers 503 like the channel page when the data API is unreachable. */
async function orUnavailable<T>(work: Promise<T>, label: string, channelId: number): Promise<T> {
	try {
		return await work;
	} catch (cause) {
		logError(label, cause, { detail: { channelId } });
		error(503, 'Channels are unavailable right now');
	}
}

export const load: PageServerLoad = async (event) => {
	const viewer = requireRight(event, 'apps');
	event.setHeaders({ 'cache-control': 'private, no-store' });
	const channelId = channelIdOf(event.params.id);
	const canModerate = hasRight(event, 'moderate');

	const channel = await orUnavailable(
		getSource(channelId),
		'newsmix channel edit: source',
		channelId
	);
	if (!channel) error(404, 'Channel not found');
	const [bloats, pending, feeds] = await orUnavailable(
		Promise.all([
			getBloats(channelId),
			canModerate ? null : getPendingEditForUser(channelId, viewer.id!),
			canModerate ? listDestinations().catch(() => null) : null
		]),
		'newsmix channel edit: form',
		channelId
	);
	const avatarId = channel.avatarFileId ?? channel.avatar ?? null;
	// The API gives the name of the feed a channel is passed on to, not its id. Unless that is
	// clear, the form leaves the field out: an empty one would take the feed away on saving.
	const named = feeds?.filter((feed) => feed.name === channel.destinationName) ?? [];
	const feedKnown = feeds !== null && named.length === (channel.destinationName ? 1 : 0);

	// A pending suggestion of this viewer is edited further instead of starting over. What it leaves
	// as it is, is null there; an empty text is a field to be emptied.
	const values = {
		channelName: pending?.channelName || channel.channelName,
		username: pending?.username ?? channel.username ?? '',
		bias: pending?.bias || channel.bias || '',
		invite: pending?.invite ?? channel.invite ?? '',
		avatar: pending?.avatar ?? avatarId ?? '',
		bloats: pending?.bloats ? parseBloats(pending.bloats) : bloats,
		// Internal fields only for moderators; they never reach anyone else.
		...(canModerate
			? {
					displayName: channel.displayName ?? '',
					description: channel.description ?? '',
					rating: channel.rating?.toString() ?? '',
					destination: feedKnown ? String(named[0]?.channelId ?? '') : '',
					isActive: channel.isActive ?? false,
					isSpread: channel.isSpread ?? true,
					category: channel.category ?? '',
					official: (channel.official == null ? '' : channel.official ? 'yes' : 'no') as
						'' | 'yes' | 'no',
					reliability: (channel.reliability?.toString() ?? '') as '' | '1' | '2' | '3' | '4' | '5',
					reliabilityNote: channel.reliabilityNote ?? ''
				}
			: {})
	};
	const form = await superValidate(values, valibot(editChannelSchema), { errors: false });

	const [avatars, row] = await Promise.all([
		avatarUrls([values.avatar || null]),
		// The channel as the list shows it, for the preview; the form works without it.
		channelIndex()
			.then(async (index) => {
				const entry = index.byId.get(channelId);
				return entry ? (await summarise([entry]))[0] : null;
			})
			.catch(() => null)
	]);

	return {
		form,
		canModerate,
		hasPending: Boolean(pending),
		row,
		channel: {
			channelId,
			name: channel.displayName || channel.channelName,
			username: channel.username
		},
		// The automated suggestion, shown next to the editors' category and official mark.
		suggestion: canModerate
			? {
					category: channel.suggestedCategory ?? null,
					official: channel.suggestedOfficial ?? null
				}
			: null,
		currentAvatar: values.avatar ? (avatars.get(values.avatar) ?? null) : null,
		/** Null when it is not clear which one the channel has. */
		destinations: feedKnown ? feeds.map(({ channelId, name }) => ({ channelId, name })) : null,
		// Account attachment is read-only here: only the collector bot may attach
		// or detach an account, since that account actually joins the channel.
		account: canModerate ? (channel.accountName ?? null) : null
	};
};

export const actions: Actions = {
	default: async (event) => {
		const viewer = requireRight(event, 'apps');
		const channelId = channelIdOf(event.params.id);
		const formData = await event.request.formData();
		const form = await superValidate(formData, valibot(editChannelSchema));
		if (!form.valid) return fail(400, { form });
		const data = form.data;

		try {
			const current = await getSource(channelId);
			const currentAvatar = current?.avatarFileId ?? current?.avatar ?? null;
			let avatar = data.avatar;
			const file = formData.get('avatarFile');
			if (file instanceof File && file.size > 0) {
				if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
					return message<EditMessage>(form, { kind: 'upload-failed' }, { status: 400 });
				}
				const upload = await uploadImageWithPreset(file, 'logo');
				if (!upload.success) {
					logError('Avatar upload failed', upload.error);
					return message<EditMessage>(form, { kind: 'upload-failed' }, { status: 502 });
				}
				avatar = (
					await insertFile({
						id: crypto.randomUUID(),
						key: upload.key,
						fileName: file.name,
						contentType: file.type,
						sizeBytes: file.size,
						uploadedBy: viewer.id!
					})
				).id;
			}

			// Public channels show the picture from Telegram and post none: a stored one stays.
			const picture = formData.has('avatar') ? nextAvatar(avatar, currentAvatar) : null;
			const values = {
				channelName: data.channelName,
				username: cleanUsername(data.username),
				bias: data.bias,
				invite: cleanInvite(data.invite)
			};

			if (hasRight(event, 'moderate')) {
				const number = (value: string | undefined) => {
					const parsed = value ? Number.parseInt(value, 10) : NaN;
					return Number.isNaN(parsed) ? null : parsed;
				};
				const reliability = number(data.reliability);
				const reliabilityNote = data.reliabilityNote || null;
				const before = current;
				const rated =
					Number(before?.reliability ?? 0) !== (reliability ?? 0) ||
					(before?.reliabilityNote || null) !== reliabilityNote;
				// apiId (the attached account) is deliberately not writable here.
				await updateSource(channelId, {
					...values,
					avatar: picture === null ? undefined : picture === '' ? null : picture,
					displayName: data.displayName || null,
					description: data.description || null,
					rating: number(data.rating),
					destination: formData.has('destination') ? number(data.destination) : undefined,
					isActive: data.isActive,
					isSpread: data.isSpread,
					category: data.category || null,
					official: data.official ? data.official === 'yes' : null,
					reliability,
					reliabilityNote,
					// The date of the rating, not of the last edit.
					...(rated && { reliabilityAt: reliability ? new Date().toISOString() : null })
				});
				if (picture !== null && currentAvatar) await deleteFileFromStorage(currentAvatar);
				await replaceBloats(channelId, data.bloats ?? []);
				refreshChannels();
			} else {
				const suggested = {
					...values,
					// Null would mean "stays as it is"; these two can be emptied.
					username: values.username ?? '',
					invite: values.invite ?? '',
					// Null leaves the picture as it is, '' removes it, a file id replaces it.
					avatar: picture,
					bloats: JSON.stringify(data.bloats ?? [])
				};
				const existing = await getPendingEditForUser(channelId, viewer.id!);
				const replaced = existing?.avatar && existing.avatar !== picture ? existing.avatar : null;
				if (existing) {
					await updatePendingEdit(existing.id, { ...suggested, createdAt: new Date() });
				} else {
					await insertPendingEdit({
						...suggested,
						channelId,
						userId: viewer.id!,
						status: 'pending'
					});
				}
				if (replaced && replaced !== currentAvatar) await deleteFileFromStorage(replaced);
			}
		} catch (err) {
			if (isRedirect(err)) throw err;
			logError('Error saving channel', err);
			return message<EditMessage>(form, { kind: 'failed' }, { status: 500 });
		}
		redirect(
			303,
			`/newsmix/channel/${channelId}${hasRight(event, 'moderate') ? '' : '?suggested'}`
		);
	}
};
