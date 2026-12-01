import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { getChannelDetail, listSources, network } from '#lib/server/newsmix/newsmixApi';
import { getAvatarUrlsByFileIds } from '#lib/server/newsmix/backblaze';
import { REACH } from '#lib/reach.js';
import { cached } from '#lib/server/core/cache.js';
import { getReach } from '#lib/server/data/reach.js';
import { resolveChannelId } from '#lib/newsmix/resolveChannel.js';
import { channelNote } from '#lib/newsmix/channelNotes.js';
import { logError } from '#lib/server/core/errorLog.js';
import { adminInfo } from '#lib/server/newsmix/visibility.js';

interface CitationLink {
	channelId: number;
	name: string;
	citations: number;
}

interface SimilarChannel {
	channelId: number;
	name: string;
	/** Internal; only sent to admins. */
	rating?: number;
}

export const load: PageServerLoad = async ({ params, locals }) => {
	const isAdmin = locals.user?.isAdmin ?? false;
	try {
		const id = /^-?\d+$/.test(params.id.trim())
			? Number(params.id.trim())
			: resolveChannelId(
					params.id,
					await cached('newsmix:sources', { ttlMs: 600_000 }, listSources)
				);
		if (id === null || !Number.isFinite(id)) throw error(404, 'Channel not found');
		const channel = await getChannelDetail(id);
		if (!channel) throw error(404, 'Channel not found');
		const avatarUrls = await getAvatarUrlsByFileIds([channel.avatarFileId]);

		// The citation graph drives both the channel statistics and the related
		// channels; "similar" channels share the region and rating of this one.
		// A missing graph must not break the channel page itself.
		const emptyGraph = {
			channels: [],
			edges: [] as { citing_id: number; cited_id: number; weight: number }[],
			stats: [] as { channel_id: number; posts: number }[]
		};
		const graph = await cached('newsmix:network', { ttlMs: 600_000 }, network).catch((err) => {
			logError('Could not load citation graph for channel', err);
			return emptyGraph;
		});
		const nodes = graph.channels.map((row) => ({
			channelId: Number(row.channelId),
			name: row.displayName || row.channelName,
			bias: row.bias ?? null,
			destination: row.destination ?? null,
			rating: row.rating ?? 0
		}));
		const byId = new Map(nodes.map((node) => [node.channelId, node]));
		const cited = new Map<number, number>();
		const citing = new Map<number, number>();
		// Keep the two directions separate so the UI can show what flows in
		// (other channels citing this one) and what flows out (this one citing others).
		const incoming = new Map<number, number>();
		const outgoing = new Map<number, number>();
		for (const edge of graph.edges) {
			const from = Number(edge.citing_id);
			const to = Number(edge.cited_id);
			const weight = Number(edge.weight);
			citing.set(from, (citing.get(from) ?? 0) + weight);
			cited.set(to, (cited.get(to) ?? 0) + weight);
			if (to === id) incoming.set(from, (incoming.get(from) ?? 0) + weight);
			else if (from === id) outgoing.set(to, (outgoing.get(to) ?? 0) + weight);
		}
		const postCounts = new Map(
			graph.stats.map((row) => [Number(row.channel_id), Number(row.posts)])
		);
		const links = (map: Map<number, number>): CitationLink[] =>
			[...map.entries()]
				.map(([otherId, citations]) => ({
					channelId: otherId,
					name: byId.get(otherId)?.name ?? String(otherId),
					citations
				}))
				.sort((a, b) => b.citations - a.citations || a.name.localeCompare(b.name))
				.slice(0, 8);

		const region = channel.bias ?? null;
		const similarChannels: SimilarChannel[] = nodes
			.filter(
				(node) =>
					node.channelId !== id &&
					(region ? node.bias === region : node.destination === (channel.destination ?? null))
			)
			.sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name))
			.slice(0, 8)
			.map((node) => ({
				channelId: node.channelId,
				name: node.name,
				...(isAdmin ? { rating: node.rating } : {})
			}));

		const isMilitaerNews = channel.username?.toLowerCase() === 'militaernews';
		return {
			note: channelNote(channel.username),
			channel: {
				channelId: channel.channelId,
				channelName: channel.channelName,
				displayName: channel.displayName || channel.channelName,
				username: channel.username,
				bias: channel.bias,
				language: channel.language,
				invite: channel.invite,
				description: channel.description,
				avatar: channel.avatarFileId ? (avatarUrls.get(channel.avatarFileId) ?? null) : null
			},
			// Rating, posting account, destination and flags never reach non-admins.
			admin: adminInfo(channel as unknown as Record<string, unknown>, isAdmin),
			stats: {
				posts: postCounts.get(id) ?? 0,
				cited: cited.get(id) ?? 0,
				citing: citing.get(id) ?? 0
			},
			incoming: links(incoming),
			outgoing: links(outgoing),
			similar: similarChannels,
			channelStats: isMilitaerNews
				? {
						subscribers: (await getReach()).flagship,
						rank: REACH.rank,
						citationIndex: REACH.citationIndex,
						mentioningChannels: REACH.mentioningChannels,
						mentions: REACH.mentions,
						forwards: REACH.forwards,
						url: '/newsmix/stats',
						asOf: REACH.asOf
					}
				: null,
			isAdmin,
			userId: locals.user?.id ?? null
		};
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		logError('newsmix channel page', err, { detail: { channel: params.id } });
		throw error(500, 'Failed to fetch channel');
	}
};
