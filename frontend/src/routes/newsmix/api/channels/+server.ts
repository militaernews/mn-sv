import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireRight } from '#lib/server/auth/viewer.js';
import { parseQuery } from '#lib/newsmix/query.js';
import { queryChannels } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

/** Further pages of the channel index ("load more"). The data is the same for
 * every member, but the route is behind a paid pass, so only the browser may
 * keep it: a shared cache would hand it to visitors without one. */
export const GET: RequestHandler = async (event) => {
	requireRight(event, 'apps');
	const offset = Math.max(0, Number(event.url.searchParams.get('offset')) || 0);
	try {
		const page = await queryChannels(parseQuery(event.url.searchParams), offset);
		return json(page, { headers: { 'cache-control': 'private, max-age=60' } });
	} catch (err) {
		logError('Newsmix channel page', err);
		return json({ error: 'unavailable' }, { status: 503 });
	}
};
