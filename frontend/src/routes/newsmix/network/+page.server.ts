import type { PageServerLoad } from './$types';
import { network as loadNetwork } from '#mix/server/newsmixApi';
import { logError } from '#lib/server/core/errorLog.js';
import { cached } from '#lib/server/core/cache.js';

interface EdgeRow {
	citing_id: number;
	cited_id: number;
	weight: number;
}
interface StatRow {
	channel_id: number;
	posts: number;
}

export const load: PageServerLoad = async () => {
	try {
		const {
			channels,
			edges: edgeRows,
			stats: statRows
		} = await cached('newsmix:network', { ttlMs: 600_000 }, loadNetwork);
		const edges = edgeRows as unknown[] as EdgeRow[];
		const stats = new Map<number, number>(
			(statRows as unknown[] as StatRow[]).map((row) => [Number(row.channel_id), Number(row.posts)])
		);
		const cited = new Map<number, number>();
		const citing = new Map<number, number>();
		for (const edge of edges) {
			cited.set(edge.cited_id, (cited.get(edge.cited_id) ?? 0) + edge.weight);
			citing.set(edge.citing_id, (citing.get(edge.citing_id) ?? 0) + edge.weight);
		}
		const nodes = channels.map((channel: any) => ({
			...channel,
			channelId: Number(channel.channelId),
			rating: channel.rating ?? 0,
			posts: stats.get(Number(channel.channelId)) ?? 0,
			cited: cited.get(Number(channel.channelId)) ?? 0,
			citing: citing.get(Number(channel.channelId)) ?? 0
		}));
		const ids = new Set(nodes.map((node) => node.channelId));
		return {
			nodes,
			edges: edges
				.filter((edge) => ids.has(Number(edge.citing_id)) && ids.has(Number(edge.cited_id)))
				.map((edge) => ({
					citing: Number(edge.citing_id),
					cited: Number(edge.cited_id),
					weight: Number(edge.weight)
				})),
			totals: { channels: nodes.length, citations: edges.length }
		};
	} catch (error) {
		logError('newsmix network page: citation graph', error);
		return { nodes: [], edges: [], totals: { channels: 0, citations: 0 } };
	}
};
