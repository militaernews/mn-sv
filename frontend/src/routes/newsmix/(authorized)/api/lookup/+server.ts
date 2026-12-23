import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireRight } from '#lib/server/auth/viewer.js';
import { logError } from '#lib/server/core/errorLog.js';
import { channelIndex } from '#lib/server/newsmix/channels.js';
import { askedIn, lookUp } from '#lib/server/newsmix/suggestions.js';

/** What Newsmix knows about a channel by `id` or `username`, and which listed channels go by
 *  `name`. The form for a new channel asks this while somebody types. */
export const GET: RequestHandler = async (event) => {
	requireRight(event, 'apps');
	try {
		const found = await lookUp(await channelIndex(), askedIn(event.url.searchParams));
		return json(found, { headers: { 'cache-control': 'private, max-age=60' } });
	} catch (err) {
		logError('Newsmix channel lookup', err);
		return json({ error: 'unavailable' }, { status: 503 });
	}
};
