import type { PageServerLoad } from './$types';
import { network as loadNetwork } from '#lib/server/newsmix/newsmixApi';
import { logError } from '#lib/server/core/errorLog.js';
import { cached } from '#lib/server/core/cache.js';
import { networkNode } from '#lib/server/newsmix/visibility.js';

interface EdgeRow {
	citing_id: number;
	cited_id: number;
	weight: number;
}
interface StatRow {
	channel_id: number;
	posts: number;
}

export const load: PageServerLoad = async ({ locals }) => {
	const isAdmin = locals.user?.isAdmin ?? false;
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
		// Only public fields leave the server; the rating is added for admins.
		const nodes = channels.map((channel) => {
			const id = Number(channel.channelId);
			return networkNode(
				channel as unknown as Record<string, unknown>,
				{ posts: stats.get(id) ?? 0, cited: cited.get(id) ?? 0, citing: citing.get(id) ?? 0 },
				isAdmin
			);
		});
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
			totals: { channels: nodes.length, citations: edges.length },
			isAdmin
		};
	} catch (error) {
		logError('newsmix network page: citation graph', error);
		return { nodes: [], edges: [], totals: { channels: 0, citations: 0 }, isAdmin };
	}
};
