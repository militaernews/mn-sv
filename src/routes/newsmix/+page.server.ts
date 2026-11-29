// @ts-nocheck - migrated from the standalone Newsmix app.
import type { PageServerLoad, Actions } from './$types';
import { error } from '@sveltejs/kit';
import { listSources } from '#mix/server/newsmixApi';
import { getAvatarUrlsByFileIds } from '#mix/server/backblaze';

async function getChannelsWithAvatars(options: { name?: string; bias?: string } = {}) {
	const results = await listSources(options);
	const avatarUrls = await getAvatarUrlsByFileIds(results.map((r: any) => r.avatarFileId));
	return results.map((channel: any) => ({
		channelId: channel.channelId,
		channelName: channel.channelName,
		displayName: channel.displayName || channel.channelName,
		username: channel.username,
		bias: channel.bias,
		invite: channel.invite,
		avatar: channel.avatarFileId ? (avatarUrls.get(channel.avatarFileId) ?? null) : null
	}));
}

export const load: PageServerLoad = async ({ url, locals }) => {
	try {
		const channels = await getChannelsWithAvatars({
			name: url.searchParams.get('name') || undefined,
			bias: url.searchParams.get('bias') || undefined
		});
		return { channels, user: locals.user, session: locals.session };
	} catch (err) {
		console.error('Error loading channels:', err);
		throw error(500, { message: 'Failed to load channels. Please try again later.' });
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
			console.error('Search failed:', err);
			return { success: false, error: 'Search failed. Please try again later.' };
		}
	}
};
