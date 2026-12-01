import type { PageServerLoad } from './$types';
import { logError } from '#lib/server/core/errorLog.js';
import { hasRight } from '#lib/server/auth/viewer.js';
import { networkNode } from '#lib/server/newsmix/visibility.js';
import { channelIndex } from '#lib/server/newsmix/channels.js';

/** The graph draws the top channels for one metric at a time; only those
 * candidates (top N for every metric) and the links between them are sent. */
const TOP = 44;

export const load: PageServerLoad = async (event) => {
	const isAdmin = hasRight(event, 'moderate');
	try {
		const { graph } = await channelIndex();
		const cited = new Map<number, number>();
		const citing = new Map<number, number>();
		for (const edge of graph.edges) {
			cited.set(edge.cited_id, (cited.get(edge.cited_id) ?? 0) + edge.weight);
			citing.set(edge.citing_id, (citing.get(edge.citing_id) ?? 0) + edge.weight);
		}
		const posts = new Map(graph.stats.map((row) => [Number(row.channel_id), Number(row.posts)]));
		// Only public fields leave the server; the rating is added for admins.
		const all = graph.channels.map((channel) => {
			const id = Number(channel.channelId);
			return networkNode(
				channel as unknown as Record<string, unknown>,
				{ posts: posts.get(id) ?? 0, cited: cited.get(id) ?? 0, citing: citing.get(id) ?? 0 },
				isAdmin
			);
		});
		const metrics = ['cited', 'citing', 'posts', ...(isAdmin ? ['rating'] : [])] as const;
		const keep = new Set<number>();
		for (const metric of metrics) {
			const value = (node: (typeof all)[number]) =>
				Number((node as Record<string, unknown>)[metric] ?? 0);
			for (const node of [...all].sort((a, b) => value(b) - value(a)).slice(0, TOP))
				keep.add(node.channelId);
		}
		const nodes = all.filter((node) => keep.has(node.channelId));
		return {
			nodes,
			edges: graph.edges
				.filter((edge) => keep.has(Number(edge.citing_id)) && keep.has(Number(edge.cited_id)))
				.map((edge) => ({
					citing: Number(edge.citing_id),
					cited: Number(edge.cited_id),
					weight: Number(edge.weight)
				})),
			totals: { channels: all.length, citations: graph.edges.length },
			isAdmin,
			loadError: false
		};
	} catch (error) {
		logError('newsmix network page: citation graph', error);
		return {
			nodes: [],
			edges: [],
			totals: { channels: 0, citations: 0 },
			isAdmin,
			loadError: true
		};
	}
};
