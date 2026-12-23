import type { PageServerLoad } from './$types';
import { requireRight } from '#lib/server/auth/viewer.js';
import { getFavorites } from '#lib/server/data/dataApi.js';
import { channelIndex, filterIndex, summarise } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';
import { alsoCited } from '#lib/newsmix/groups.js';
import { DEFAULT_QUERY } from '#lib/newsmix/query.js';
import type { ChannelIdea } from '#lib/newsmix/types.js';

const IDEAS = 6;

/** The viewer's saved channels, resolved from the shared index, and channels that would fit
 * them. Personal, so this page is never cached by a shared cache. */
export const load: PageServerLoad = async (event) => {
	const viewer = requireRight(event, 'apps');
	event.setHeaders({ 'cache-control': 'private, no-store' });
	try {
		const [ids, index] = await Promise.all([getFavorites(viewer.id!), channelIndex()]);
		const own = new Set(ids.map(Number));
		const entries = [...own].map((id) => index.byId.get(id)).filter((entry) => entry !== undefined);

		let ideas = alsoCited(index.graph.edges, own, IDEAS)
			.map(({ channelId, by }) => ({ entry: index.byId.get(channelId), by }))
			.flatMap(({ entry, by }) => (entry ? [{ entry, by }] : []));
		if (!ideas.length) {
			ideas = filterIndex(index.entries, DEFAULT_QUERY)
				.filter((entry) => !own.has(entry.summary.channelId))
				.slice(0, IDEAS)
				.map((entry) => ({ entry, by: 0 }));
		}

		const [channels, others] = await Promise.all([
			summarise(entries),
			summarise(ideas.map((idea) => idea.entry))
		]);
		return {
			channels,
			ideas: others.map((channel, i): ChannelIdea => ({ channel, by: ideas[i].by })),
			loadError: false
		};
	} catch (err) {
		logError('Newsmix favourites', err);
		return { channels: [], ideas: [] as ChannelIdea[], loadError: true };
	}
};
