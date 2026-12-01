import { fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import {
	deletePendingCreation,
	deletePendingEdit,
	getPendingCreation,
	getPendingEdit,
	listSources,
	listSubmissions
} from '#lib/server/newsmix/newsmixApi';
import { deleteFileFromStorage, getAvatarUrlsByFileIds } from '#lib/server/newsmix/backblaze';
import { logError } from '#lib/server/core/errorLog.js';

async function getChannelsWithAvatars(options: { name?: string; bias?: string } = {}) {
	const results = await listSources(options);
	// Avatars are cosmetic; a storage hiccup must not hide the channel list.
	const avatarUrls = await getAvatarUrlsByFileIds(results.map((r: any) => r.avatarFileId)).catch(
		(err) => {
			logError('Could not load Newsmix avatars', err);
			return new Map<string, string>();
		}
	);
	return results.map((channel: any) => ({
		channelId: channel.channelId,
		channelName: channel.channelName,
		displayName: channel.displayName || channel.channelName,
		username: channel.username,
		bias: channel.bias,
		language: channel.language,
		invite: channel.invite,
		avatar: channel.avatarFileId ? (avatarUrls.get(channel.avatarFileId) ?? null) : null
	}));
}

async function submissionsFor(userId: string | undefined) {
	if (!userId) return null;
	try {
		const { creations, edits } = await listSubmissions(userId);
		return {
			creations: creations.map((item) => ({
				id: item.id,
				channelName: item.channelName,
				status: item.status,
				createdAt: item.createdAt
			})),
			edits: edits.map((item) => ({
				id: item.id,
				channelName: item.channelName,
				status: item.status,
				createdAt: item.createdAt
			}))
		};
	} catch (err) {
		logError('Could not load submissions', err);
		return { creations: [], edits: [] };
	}
}

export const load: PageServerLoad = async ({ url, locals }) => {
	try {
		const channels = await getChannelsWithAvatars({
			name: url.searchParams.get('name') || undefined,
			bias: url.searchParams.get('bias') || undefined
		});
		return {
			channels,
			user: locals.user,
			session: locals.session,
			submissions: await submissionsFor(locals.user?.id)
		};
	} catch (err) {
		// A data-API outage should not turn the whole app into an error page.
		logError('Error loading channels', err);
		return {
			channels: [],
			user: locals.user,
			session: locals.session,
			submissions: await submissionsFor(locals.user?.id),
			loadError: 'Channels are unavailable right now. Please try again later.'
		};
	}
};

export const actions: Actions = {
	search: async ({ request }) => {
		const data = await request.formData();
		try {
			const channels = await getChannelsWithAvatars({
				name: data.get('name')?.toString() || undefined,
				bias: data.get('bias')?.toString() || undefined
			});
			return { success: true, channels };
		} catch (err) {
			logError('Search failed', err);
			return { success: false, error: 'Search failed. Please try again later.' };
		}
	},
	deleteCreation: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'You must be logged in' });
		const id = Number((await request.formData()).get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid submission ID' });
		const submission = await getPendingCreation(id, locals.user.id);
		if (!submission || submission.status !== 'pending') return fail(404, { error: 'Not found' });
		if (submission.avatar) await deleteFileFromStorage(submission.avatar);
		await deletePendingCreation(id);
		return { success: true };
	},
	deleteEdit: async ({ request, locals }) => {
		if (!locals.user) return fail(401, { error: 'You must be logged in' });
		const id = Number((await request.formData()).get('id'));
		if (!Number.isInteger(id) || id <= 0) return fail(400, { error: 'Invalid submission ID' });
		const edit = await getPendingEdit(id, locals.user.id);
		if (!edit || edit.status !== 'pending') return fail(404, { error: 'Not found' });
		if (edit.avatar) await deleteFileFromStorage(edit.avatar);
		await deletePendingEdit(id);
		return { success: true };
	}
};
