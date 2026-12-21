import { error, fail, isRedirect, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { message, superValidate } from 'sveltekit-superforms';
import { valibot } from 'sveltekit-superforms/adapters';
import {
	getAccount,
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
import { uploadImageWithPreset } from '#lib/server/newsmix/backblaze';
import { cleanInvite, cleanUsername, editChannelSchema } from '#lib/newsmix/channelForm.js';
import { hasRight, requireRight } from '#lib/server/auth/viewer.js';
import { avatarUrls, refreshChannels } from '#lib/server/newsmix/channels.js';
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
	const [bloats, pending] = await orUnavailable(
		Promise.all([
			getBloats(channelId),
			canModerate ? null : getPendingEditForUser(channelId, viewer.id!)
		]),
		'newsmix channel edit: form',
		channelId
	);
	const avatarId = channel.avatarFileId ?? channel.avatar ?? null;
	// Start these before the form is built: they only need the channel itself,
	// and building the form is pure CPU time that would otherwise serialize them.
	const destinations = canModerate ? listDestinations().catch(() => []) : Promise.resolve([]);
	const account =
		canModerate && channel.apiId
			? getAccount(channel.apiId).catch(() => null)
			: Promise.resolve(null);

	// A pending suggestion of this viewer is edited further instead of starting over.
	const values = {
		channelName: pending?.channelName || channel.channelName,
		username: (pending ? pending.username : channel.username) ?? '',
		bias: pending?.bias || channel.bias || '',
		invite: (pending ? pending.invite : channel.invite) ?? '',
		avatar: (pending ? pending.avatar : avatarId) ?? '',
		bloats: pending?.bloats ? parseBloats(pending.bloats) : bloats,
		// Internal fields only for moderators; they never reach anyone else.
		...(canModerate
			? {
					displayName: channel.displayName ?? '',
					description: channel.description ?? '',
					rating: channel.rating?.toString() ?? '',
					destination: channel.destination?.toString() ?? '',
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

	const [destinationRows, accountRow, avatars] = await Promise.all([
		destinations,
		account,
		avatarUrls([values.avatar || null])
	]);

	return {
		form,
		canModerate,
		hasPending: Boolean(pending),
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
		destinations: destinationRows.map((destination) => ({
			channelId: destination.channelId,
			name: destination.name
		})),
		// Account attachment is read-only here: only the collector bot may attach
		// or detach an account, since that account actually joins the channel.
		account: accountRow?.name ?? null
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
			let avatar = data.avatar || null;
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

			const values = {
				channelName: data.channelName,
				username: cleanUsername(data.username),
				bias: data.bias,
				invite: cleanInvite(data.invite),
				avatar
			};

			if (hasRight(event, 'moderate')) {
				const number = (value: string | undefined) => {
					const parsed = value ? Number.parseInt(value, 10) : NaN;
					return Number.isNaN(parsed) ? null : parsed;
				};
				// apiId (the attached account) is deliberately not writable here.
				await updateSource(channelId, {
					...values,
					displayName: data.displayName || null,
					description: data.description || null,
					rating: number(data.rating),
					destination: number(data.destination),
					isActive: data.isActive,
					isSpread: data.isSpread,
					category: data.category || null,
					official: data.official ? data.official === 'yes' : null,
					reliability: data.reliability ? Number(data.reliability) : null,
					reliabilityNote: data.reliabilityNote || null,
					reliabilityAt: new Date().toISOString()
				});
				await replaceBloats(channelId, data.bloats ?? []);
				refreshChannels();
			} else {
				const bloats = JSON.stringify(data.bloats ?? []);
				const existing = await getPendingEditForUser(channelId, viewer.id!);
				if (existing) {
					await updatePendingEdit(existing.id, { ...values, bloats, createdAt: new Date() });
				} else {
					await insertPendingEdit({
						...values,
						channelId,
						userId: viewer.id!,
						bloats,
						status: 'pending'
					});
				}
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
