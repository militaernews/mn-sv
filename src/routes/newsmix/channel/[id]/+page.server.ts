import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { getChannelDetail, listSources, network } from '#mix/server/newsmixApi';
import { getAvatarUrlsByFileIds } from '#mix/server/backblaze';
import { REACH } from '#lib/reach.js';

interface CitationLink {
	channelId: number;
	name: string;
	citations: number;
}

interface SimilarChannel {
	channelId: number;
	name: string;
	rating: number;
}

export const load: PageServerLoad = async ({ params, locals }) => {
	let id: number;
	if (params.id.startsWith('@')) {
		const username = params.id.slice(1).toLowerCase();
		const match = (await listSources()).find(
			(source) => source.username?.toLowerCase() === username
		);
		if (!match) throw error(404, 'Channel not found');
		id = Number(match.channelId);
	} else {
		id = parseInt(params.id);
	}
	if (!Number.isFinite(id)) throw error(400, 'Invalid channel ID');
	try {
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
		const graph = await network().catch((err) => {
			console.error('Could not load citation graph for channel:', err);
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
			.map((node) => ({ channelId: node.channelId, name: node.name, rating: node.rating }));

		const isMilitaerNews = channel.username?.toLowerCase() === 'militaernews';
		return {
			channel: {
				channelId: channel.channelId,
				channelName: channel.channelName,
				displayName: channel.displayName || channel.channelName,
				username: channel.username,
				bias: channel.bias,
				language: channel.language,
				invite: channel.invite,
				description: channel.description,
				rating: channel.rating,
				isActive: channel.isActive,
				isSpread: channel.isSpread,
				avatar: channel.avatarFileId ? (avatarUrls.get(channel.avatarFileId) ?? null) : null,
				destinationName: channel.destinationName,
				accountName: channel.accountName
			},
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
						subscribers: REACH.subscribers,
						rank: REACH.rank,
						citationIndex: REACH.citationIndex,
						mentioningChannels: REACH.mentioningChannels,
						mentions: REACH.mentions,
						forwards: REACH.forwards,
						url: '/newsmix/stats',
						asOf: REACH.asOf
					}
				: null,
			isAdmin: locals.user?.isAdmin ?? false,
			userId: locals.user?.id ?? null
		};
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error('Error fetching channel:', err);
		throw error(500, 'Failed to fetch channel');
	}
};
