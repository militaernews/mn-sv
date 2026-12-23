import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireRight } from '#lib/server/auth/viewer.js';
import { parseQuery } from '#lib/newsmix/query.js';
import { drawChannel } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

/** One channel drawn at random from the list the address describes. `seen` names the ones that
 * were just shown, so that the same channel does not come up twice in a row. */
export const GET: RequestHandler = async (event) => {
	requireRight(event, 'apps');
	const { searchParams } = event.url;
	const seen = (searchParams.get('seen') ?? '').split(',').map(Number).filter(Boolean).slice(-40);
	try {
		const drawn = await drawChannel(parseQuery(searchParams), seen);
		return json(drawn, {
			status: drawn ? 200 : 404,
			headers: { 'cache-control': 'private, no-store' }
		});
	} catch (err) {
		logError('Newsmix random channel', err);
		return json({ error: 'unavailable' }, { status: 503 });
	}
};
