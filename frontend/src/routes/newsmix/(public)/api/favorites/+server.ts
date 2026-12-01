import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getFavorites, setFavorite } from '#lib/server/data/dataApi.js';
import { requireRight } from '#lib/server/auth/viewer.js';

/** Favourites are personal: never cached by a shared cache. */
const PRIVATE = { 'cache-control': 'private, no-store' };

/** Telegram channel ids are negative (-100…), so any non-zero safe integer is valid. */
async function channelIdFrom(request: Request): Promise<number> {
	const body = (await request.json().catch(() => ({}))) as { channelId?: unknown };
	const channelId = Number(body?.channelId);
	if (!Number.isSafeInteger(channelId) || channelId === 0) error(400, 'Invalid channel id');
	return channelId;
}

/** The signed-in viewer's saved channel ids. */
export const GET: RequestHandler = async (event) => {
	const viewer = requireRight(event, 'apps');
	return json({ ids: await getFavorites(viewer.id!) }, { headers: PRIVATE });
};

export const POST: RequestHandler = async (event) => {
	const viewer = requireRight(event, 'apps');
	await setFavorite(viewer.id!, await channelIdFrom(event.request), true);
	return json({ ok: true }, { headers: PRIVATE });
};

export const DELETE: RequestHandler = async (event) => {
	const viewer = requireRight(event, 'apps');
	await setFavorite(viewer.id!, await channelIdFrom(event.request), false);
	return json({ ok: true }, { headers: PRIVATE });
};
