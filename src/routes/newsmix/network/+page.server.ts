// @ts-nocheck - migrated from the standalone Newsmix app.
import type { PageServerLoad } from './$types';
import { db } from '#mix/server/db';
import { sources } from '#mix/server/schema';
import { eq, sql } from 'drizzle-orm';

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
		const [channels, edgeResult, statResult] = await Promise.all([
			db
				.select({
					channelId: sources.channelId,
					channelName: sources.channelName,
					displayName: sources.displayName,
					username: sources.username,
					bias: sources.bias,
					rating: sources.rating
				})
				.from(sources)
				.where(eq(sources.isActive, true)),
			db.execute(sql`select citing_id, cited_id, weight from citation_edges`),
			db.execute(sql`select channel_id, posts from channel_stats`)
		]);

		const edgeRows = ((edgeResult as { rows?: unknown[] }).rows ?? edgeResult) as unknown[];
		const statRows = ((statResult as { rows?: unknown[] }).rows ?? statResult) as unknown[];
		const edges: EdgeRow[] = edgeRows as EdgeRow[];
		const stats = new Map<number, number>(
			(statRows as StatRow[]).map((row) => [row.channel_id, row.posts])
		);
		const cited = new Map<number, number>();
		const citing = new Map<number, number>();
		for (const edge of edges) {
			cited.set(edge.cited_id, (cited.get(edge.cited_id) ?? 0) + edge.weight);
			citing.set(edge.citing_id, (citing.get(edge.citing_id) ?? 0) + edge.weight);
		}

		const nodes = channels.map((channel) => ({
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
		console.error('Could not load citation graph:', error);
		return { nodes: [], edges: [], totals: { channels: 0, citations: 0 } };
	}
};
