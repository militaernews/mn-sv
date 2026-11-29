// @ts-nocheck - migrated from the standalone Newsmix app.
import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { getChannelDetail } from '#mix/server/newsmixApi';
import { getAvatarUrlsByFileIds } from '#mix/server/backblaze';

export const load: PageServerLoad = async ({ params, locals }) => {
	const id = parseInt(params.id);
	if (isNaN(id)) throw error(400, 'Invalid channel ID');
	try {
		const channel = await getChannelDetail(id);
		if (!channel) throw error(404, 'Channel not found');
		const avatarUrls = await getAvatarUrlsByFileIds([channel.avatarFileId]);
		return {
			channel: {
				channelId: channel.channelId,
				channelName: channel.channelName,
				displayName: channel.displayName || channel.channelName,
				username: channel.username,
				bias: channel.bias,
				invite: channel.invite,
				description: channel.description,
				rating: channel.rating,
				isActive: channel.isActive,
				isSpread: channel.isSpread,
				avatar: channel.avatarFileId ? (avatarUrls.get(channel.avatarFileId) ?? null) : null,
				destinationName: channel.destinationName,
				accountName: channel.accountName
			},
			isAdmin: locals.user?.isAdmin ?? false
		};
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error('Error fetching channel:', err);
		throw error(500, 'Failed to fetch channel');
	}
};
