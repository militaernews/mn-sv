import type { PageServerLoad } from './$types';
import { logError } from '#lib/server/core/errorLog.js';
import { cached } from '#lib/server/core/cache.js';
import { channelIndex } from '#lib/server/newsmix/channels.js';
import { buildNetworkView, type NetworkView } from '#lib/server/newsmix/networkView.js';

/** Laid out once per index snapshot and shared by every viewer: the view holds
 * only public fields (names, regions, link counts, editorial reliability). */
function networkView(): Promise<NetworkView> {
	return cached('newsmix:network-view', { ttlMs: 300_000 }, async () =>
		buildNetworkView(await channelIndex())
	);
}

export const load: PageServerLoad = async () => {
	try {
		return { view: await networkView(), loadError: false };
	} catch (error) {
		logError('newsmix network page: citation graph', error);
		return {
			view: { nodes: [], edges: [], totals: { channels: 0, links: 0, mentions: 0, forwards: 0 } },
			loadError: true
		};
	}
};
