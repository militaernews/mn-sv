import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireRight } from '#lib/server/auth/viewer.js';
import { parseQuery } from '#lib/newsmix/query.js';
import {
	channelIndex,
	findChannel,
	queryChannels,
	summarise
} from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

/** The most channels one request can name. */
const MOST_NAMED = 12;

/** Further pages of the channel index ("load more"), or with `ids` the named channels (numeric
 * ids or @handles, in that order). The data is the same for every member, but the route is behind
 * a paid pass, so only the browser may keep it: a shared cache would hand it to visitors without
 * one. */
export const GET: RequestHandler = async (event) => {
	requireRight(event, 'apps');
	const { searchParams } = event.url;
	const offset = Math.max(0, Number(searchParams.get('offset')) || 0);
	const named = searchParams.get('ids')?.split(',').filter(Boolean).slice(0, MOST_NAMED);
	try {
		if (named) {
			const index = await channelIndex();
			const entries = named
				.map((id) => findChannel(index, id))
				.filter((entry) => entry !== null)
				.filter((entry, i, all) => all.indexOf(entry) === i);
			return json(
				{ items: await summarise(entries), total: entries.length, offset: 0, next: null },
				{ headers: { 'cache-control': 'private, max-age=60' } }
			);
		}
		const page = await queryChannels(parseQuery(searchParams), offset);
		return json(page, { headers: { 'cache-control': 'private, max-age=60' } });
	} catch (err) {
		logError('Newsmix channel page', err);
		return json({ error: 'unavailable' }, { status: 503 });
	}
};
