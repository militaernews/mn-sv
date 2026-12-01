// src/routes/favorites/+page.server.ts
import type { PageServerLoad } from './$types';
import { listSourcesByIds } from '#lib/server/newsmix/newsmixApi';
import { getAvatarUrlsByFileIds } from '#lib/server/newsmix/backblaze';
import { logError } from '#lib/server/core/errorLog.js';

export const load: PageServerLoad = async ({ url, locals }) => {
	const idsParam = url.searchParams.get('ids');

	if (!idsParam) {
		return {
			channels: [],
			user: locals.user ?? null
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
			channels: channelsWithAvatars,
			user: locals.user ?? null
		};
	} catch (err) {
		logError('Error fetching favorite channels', err);
		return {
			channels: [],
			user: locals.user ?? null
		};
	}
};
