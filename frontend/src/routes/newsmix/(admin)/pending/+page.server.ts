import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	deletePendingCreation,
	deletePendingEdit,
	getBloats,
	getPendingCreation,
	getPendingEdit,
	getSource,
	insertSource,
	listPending,
	listSubmissions,
	replaceBloats,
	updatePendingCreation,
	updatePendingEdit,
	updateSource,
	type AvatarFile
} from '#lib/server/newsmix/newsmixApi';
import { deleteFileFromStorage } from '#lib/server/newsmix/backblaze';
import { logError } from '#lib/server/core/errorLog.js';
import { hasRight, requireRight } from '#lib/server/auth/viewer.js';
import { avatarUrls, channelIndex, refreshChannels } from '#lib/server/newsmix/channels.js';
import { knownChannel } from '#lib/server/newsmix/suggestions.js';
import { nextAvatar } from '#lib/newsmix/channelForm.js';

const avatarUrl = (file: AvatarFile | null) =>
	file?.key ? `/newsmix/api/avatar/${encodeURIComponent(file.key)}` : null;

function parseBloats(json: string | null): string[] | null {
	if (json === null) return null;
	try {
		const value = JSON.parse(json);
		return Array.isArray(value) ? value.map(String) : [];
	} catch {
		return [];
	}
}

// Unknown dates stay empty: the page shows nothing rather than 1 Jan 1970.
const iso = (value: string | Date | null) => (value ? new Date(value).toISOString() : '');

/** A case that nobody has decided yet: two moderators can have the same queue on their screens,
 *  and the second answer must not undo the first. */
const stillOpen = <T extends { status: string }>(row: T | null) =>
	row?.status === 'pending' ? row : null;

/** Moderators review everything that is pending; everyone else sees what they submitted. */
export const load: PageServerLoad = async (event) => {
	const viewer = requireRight(event, 'apps');
	event.setHeaders({ 'cache-control': 'private, no-store' });
	const canModerate = hasRight(event, 'moderate');

	if (!canModerate) {
		try {
			const [{ creations, edits }, index] = await Promise.all([
				listSubmissions(viewer.id!),
				// Only for names and pictures: the list works without them.
				channelIndex().catch(() => null)
			]);
			// An edit carries only what it changes: the channel itself comes from the catalogue.
			const channels = edits.map((item) => index?.byId.get(Number(item.channelId)) ?? null);
			const pictures = await avatarUrls(channels.map((entry) => entry?.avatarFileId));
			const mine = [
				...creations.map((item) => ({
					kind: 'creation' as const,
					id: item.id,
					channelId: item.channelId === null ? null : Number(item.channelId),
					name: item.channelName,
					username: item.username || null,
					avatar: avatarUrl(item.avatarFile),
					status: item.status,
					createdAt: iso(item.createdAt),
					decidedAt: iso(item.reviewedAt)
				})),
				...edits.map((item, i) => ({
					kind: 'edit' as const,
					id: item.id,
					channelId: item.channelId === null ? null : Number(item.channelId),
					name: channels[i]?.summary.name ?? item.channelName,
					username: channels[i]?.summary.username ?? null,
					avatar: pictures.get(channels[i]?.avatarFileId ?? '') ?? null,
					status: item.status,
					createdAt: iso(item.createdAt),
					decidedAt: iso(item.reviewedAt)
				}))
			].sort((a, b) => (b.createdAt || '0').localeCompare(a.createdAt || '0'));
			return { canModerate, mine, edits: [], creations: [], loadError: false };
		} catch (err) {
			logError('Newsmix submissions', err);
			return { canModerate, mine: [], edits: [], creations: [], loadError: true };
		}
	}

	try {
		const [{ edits, creations }, index] = await Promise.all([listPending(), channelIndex()]);
		const current = edits.map((item) => index.byId.get(Number(item.edit.channelId)) ?? null);
		const [sourceAvatars, filters] = await Promise.all([
			avatarUrls(current.map((entry) => entry?.avatarFileId)),
			// Only an edit that touches the text filters needs those in use beside it.
			Promise.all(
				edits.map(({ edit }) =>
					edit.bloats === null ? null : getBloats(Number(edit.channelId)).catch(() => null)
				)
			)
		]);
		return {
			canModerate,
			mine: [],
			edits: edits.map((item, i) => {
				const entry = current[i];
				const row = entry?.row;
				const picture = nextAvatar(item.edit.avatar, row?.avatarFileId ?? row?.avatar ?? null);
				return {
					id: item.edit.id,
					channelId: Number(item.edit.channelId),
					submittedBy: item.user.username ?? null,
					createdAt: iso(item.edit.createdAt),
					current: {
						channelName: row?.channelName ?? item.source.channelName ?? null,
						username: row?.username ?? null,
						bias: row?.bias ?? null,
						invite: row?.invite ?? null,
						avatar: entry?.avatarFileId ? (sourceAvatars.get(entry.avatarFileId) ?? null) : null,
						bloats: filters[i]
					},
					proposed: {
						channelName: item.edit.channelName,
						username: item.edit.username,
						bias: item.edit.bias,
						invite: item.edit.invite,
						avatar: picture && picture !== '' ? avatarUrl(item.editAvatarFile) : null,
						avatarChanged: picture !== null,
						bloats: parseBloats(item.edit.bloats)
					}
				};
			}),
			creations: creations.map((item) => ({
				id: item.creation.id,
				channelId: item.creation.channelId === null ? null : Number(item.creation.channelId),
				channelName: item.creation.channelName,
				username: item.creation.username || null,
				bias: item.creation.bias,
				invite: item.creation.invite,
				avatar: avatarUrl(item.avatarFile),
				bloats: parseBloats(item.creation.bloats) ?? [],
				submittedBy: item.user.username ?? null,
				createdAt: iso(item.creation.createdAt),
				known: knownChannel(index, {
					channelId: item.creation.channelId === null ? null : Number(item.creation.channelId),
					username: item.creation.username || null
				})
			})),
			loadError: false
		};
	} catch (err) {
		logError('Newsmix pending review', err);
		return { canModerate, mine: [], edits: [], creations: [], loadError: true };
	}
};

const idFrom = async (request: Request, field: string) => {
	const id = Number((await request.formData()).get(field));
	return Number.isInteger(id) && id > 0 ? id : null;
};

const reviewed = (reviewer: string, status: 'approved' | 'rejected') => ({
	status,
	reviewedAt: new Date(),
	reviewedBy: reviewer
});

export const actions: Actions = {
	approve: async (event) => {
		const viewer = requireRight(event, 'moderate');
		const editId = await idFrom(event.request, 'editId');
		const edit = editId ? stillOpen(await getPendingEdit(editId)) : null;
		if (!editId || !edit) return fail(404, { error: 'not-found' });
		try {
			const source = await getSource(Number(edit.channelId));
			const previousAvatar = source?.avatarFileId ?? source?.avatar ?? null;
			const picture = nextAvatar(edit.avatar, previousAvatar);
			const update: Record<string, string | null> = {};
			for (const key of ['channelName', 'username', 'bias', 'invite'] as const) {
				// Null means "stays as it is", an empty handle or invite link is taken away.
				if (edit[key] !== null && edit[key] !== undefined) update[key] = edit[key] || null;
			}
			if (picture === '') update.avatar = null;
			else if (picture !== null) update.avatar = picture;
			await updateSource(Number(edit.channelId), update);
			if (picture !== null && previousAvatar) {
				await deleteFileFromStorage(previousAvatar);
			}
			const bloats = parseBloats(edit.bloats);
			if (bloats) await replaceBloats(Number(edit.channelId), bloats);
			await updatePendingEdit(editId, reviewed(viewer.id!, 'approved'));
			refreshChannels();
			return { done: 'approved' };
		} catch (err) {
			logError('Error approving edit', err);
			return fail(500, { error: 'approve-failed' });
		}
	},

	reject: async (event) => {
		const viewer = requireRight(event, 'moderate');
		const editId = await idFrom(event.request, 'editId');
		const edit = editId ? stillOpen(await getPendingEdit(editId)) : null;
		if (!editId || !edit) return fail(404, { error: 'not-found' });
		if (edit.avatar) await deleteFileFromStorage(edit.avatar);
		await updatePendingEdit(editId, reviewed(viewer.id!, 'rejected'));
		return { done: 'rejected' };
	},

	approveCreation: async (event) => {
		const viewer = requireRight(event, 'moderate');
		const creationId = await idFrom(event.request, 'creationId');
		const creation = creationId ? stillOpen(await getPendingCreation(creationId)) : null;
		if (!creationId || !creation) return fail(404, { error: 'not-found' });
		try {
			await insertSource({
				channelId: creation.channelId,
				channelName: creation.channelName,
				username: creation.username || null,
				bias: creation.bias,
				invite: creation.invite,
				avatar: creation.avatar
			});
			const bloats = parseBloats(creation.bloats);
			if (bloats?.length) await replaceBloats(Number(creation.channelId), bloats);
			await updatePendingCreation(creationId, reviewed(viewer.id!, 'approved'));
			refreshChannels();
			return { done: 'approved' };
		} catch (err) {
			logError('Error approving creation', err);
			return fail(500, { error: 'approve-creation-failed' });
		}
	},

	rejectCreation: async (event) => {
		const viewer = requireRight(event, 'moderate');
		const creationId = await idFrom(event.request, 'creationId');
		const creation = creationId ? stillOpen(await getPendingCreation(creationId)) : null;
		if (!creationId || !creation) return fail(404, { error: 'not-found' });
		if (creation.avatar) await deleteFileFromStorage(creation.avatar);
		await updatePendingCreation(creationId, reviewed(viewer.id!, 'rejected'));
		return { done: 'rejected' };
	},

	/** Withdraw one's own pending edit. */
	remove: async (event) => {
		const viewer = requireRight(event, 'apps');
		const editId = await idFrom(event.request, 'editId');
		const edit = editId ? await getPendingEdit(editId, viewer.id!) : null;
		if (!editId || !edit || edit.userId !== viewer.id || edit.status !== 'pending') {
			return fail(404, { error: 'not-found' });
		}
		if (edit.avatar) await deleteFileFromStorage(edit.avatar);
		await deletePendingEdit(editId);
		return { done: 'withdrawn' };
	},

	/** Withdraw one's own pending channel submission. */
	removeCreation: async (event) => {
		const viewer = requireRight(event, 'apps');
		const creationId = await idFrom(event.request, 'creationId');
		const creation = creationId ? await getPendingCreation(creationId, viewer.id!) : null;
		if (
			!creationId ||
			!creation ||
			creation.userId !== viewer.id ||
			creation.status !== 'pending'
		) {
			return fail(404, { error: 'not-found' });
		}
		if (creation.avatar) await deleteFileFromStorage(creation.avatar);
		await deletePendingCreation(creationId);
		return { done: 'withdrawn' };
	}
};
