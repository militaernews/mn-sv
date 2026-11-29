// @ts-nocheck - migrated from the standalone Newsmix app.
// src/routes/favorites/+page.server.ts
import type { PageServerLoad } from './$types';
import { listSourcesByIds } from '#mix/server/newsmixApi';
import { getAvatarUrlsByFileIds } from '#mix/server/backblaze';

export const load: PageServerLoad = async ({ url }) => {
	const idsParam = url.searchParams.get('ids');

	if (!idsParam) {
		return {
			channels: []
		};
	}

	try {
		const ids = idsParam
			.split(',')
			.map((id: string) => parseInt(id))
			.filter((id: number) => !isNaN(id));

		if (ids.length === 0) {
			return {
				channels: []
			};
		}

		const results = await listSourcesByIds(ids);

		const avatarUrls = await getAvatarUrlsByFileIds(results.map((r) => r.avatarFileId));

		const channelsWithAvatars = results.map((channel) => ({
			channelId: channel.channelId,
			channelName: channel.channelName,
			username: channel.username,
			bias: channel.bias,
			invite: channel.invite,
			avatar: channel.avatarFileId ? (avatarUrls.get(channel.avatarFileId) ?? null) : null
		}));

		return {
			channels: channelsWithAvatars
		};
	} catch (err) {
		console.error('Error fetching favorite channels:', err);
		return {
			channels: []
		};
	}
};
