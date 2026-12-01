// src/routes/api/favorites/+server.ts
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { listSourcesByIds } from '#lib/server/newsmix/newsmixApi';
import { getAvatarUrlsByFileIds } from '#lib/server/newsmix/backblaze';
import { getFavorites, setFavorite } from '#lib/server/data/dataApi.js';
import { logError } from '#lib/server/core/errorLog.js';

function userId(locals: App.Locals): string {
	if (!locals.user) throw error(401, 'Sign in to save favorites');
	return locals.user.id;
}

/** With `ids`, resolve channel cards; without it, return the account's saved ids. */
export const GET: RequestHandler = async ({ url, locals }) => {
	const idsParam = url.searchParams.get('ids');
	if (!idsParam) {
		if (!locals.user) return json({ ids: [], channels: [] });
		return json({ ids: await getFavorites(locals.user.id), channels: [] });
	}

	try {
		const ids = idsParam
			.split(',')
			.map((id: string) => parseInt(id))
			.filter((id: number) => !isNaN(id));

		if (ids.length === 0) {
			return json({ channels: [] });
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

		return json({ channels: channelsWithAvatars });
	} catch (err) {
		logError('Error fetching favorite channels', err);
		return json({ channels: [], error: 'Failed to load favorites' }, { status: 500 });
	}
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const channelId = Number((await request.json().catch(() => ({})))?.channelId);
	if (!Number.isInteger(channelId) || channelId <= 0) throw error(400, 'Invalid channel id');
	await setFavorite(userId(locals), channelId, true);
	return json({ ok: true });
};

export const DELETE: RequestHandler = async ({ locals, request }) => {
	const channelId = Number((await request.json().catch(() => ({})))?.channelId);
	if (!Number.isInteger(channelId) || channelId <= 0) throw error(400, 'Invalid channel id');
	await setFavorite(userId(locals), channelId, false);
	return json({ ok: true });
};
