import type { PageServerLoad } from './$types';
import { logError } from '#lib/server/core/errorLog.js';
import { cached } from '#lib/server/core/cache.js';
import { avatarUrls, channelIndex } from '#lib/server/newsmix/channels.js';
import { buildNetworkView, type NetworkView } from '#lib/server/newsmix/networkView.js';

/** Laid out once per index snapshot and shared by every viewer: the view holds
 * only public fields (names, regions, link counts, editorial reliability). */
function networkView(): Promise<NetworkView> {
	return cached('newsmix:network-view', { ttlMs: 300_000, swr: true }, async () => {
		const index = await channelIndex();
		const view = buildNetworkView(index);
		const fileIds = new Map(
			view.nodes.map((node) => [node.id, index.byId.get(node.id)?.avatarFileId])
		);
		const urls = await avatarUrls([...fileIds.values()]);
		for (const node of view.nodes) {
			const fileId = fileIds.get(node.id);
			node.avatar = fileId ? (urls.get(fileId) ?? null) : null;
		}
		return view;
	});
}

const EMPTY: NetworkView = {
	nodes: [],
	edges: [],
	communities: [],
	bounds: { x: 0, y: 0, w: 0, h: 0 },
	totals: { channels: 0, links: 0, mentions: 0, forwards: 0 }
};

export const load: PageServerLoad = async () => {
	try {
		return { view: await networkView(), loadError: false };
	} catch (error) {
		logError('newsmix network page: citation graph', error);
		return { view: EMPTY, loadError: true };
	}
};
