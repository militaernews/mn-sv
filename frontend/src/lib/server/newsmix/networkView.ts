/** The Newsmix network view: which channels link to which, grouped into
 * communities and laid out once on the server so the browser only draws.
 *
 * A link counts the forwards and `t.me/…` mentions from one source to another.
 * Influence is a PageRank over those links: a link from a channel that is
 * itself often linked weighs more, and a link from a channel with a larger
 * audience weighs more than the same link from a small one, similar to
 * TGStat's citation index.
 * Communities are Louvain clusters of the symmetrised link weights.
 *
 * The posts Newsmix itself forwards into its own channels are on the map as
 * routes. They say nothing about who trusts whom, so neither influence nor
 * communities nor the figures of the sources count them. */
import { blobPath, bubbleRadius, GAP, packBubbles } from '#lib/newsmix/bubbleLayout.js';
import { detectCommunities } from '#lib/newsmix/communities.js';
import type { NetworkMap } from '#lib/newsmix/networkMap.js';
import { rates, score } from '#lib/newsmix/reliability.js';
import type { NetworkCommunity, NetworkNode } from '#lib/newsmix/types.js';
import { fold } from '#lib/newsmix/query.js';
import type { ChannelIndex, IndexEntry } from './channels.js';

/** Largest number of channels and links sent to the browser. */
export const MAX_NODES = 160;
/** Slots kept for channels known only from links, out of MAX_NODES. */
export const MAX_UNTRACKED = 24;
export const MAX_EDGES = 900;
/** Sources outside the Newsmix feeds need at least this many forwards and
 * mentions with feed sources to be shown. */
export const MIN_OUTSIDE_WEIGHT = 5;

export type {
	NetworkCommunity,
	NetworkEdge,
	NetworkNode,
	NetworkView
} from '#lib/newsmix/types.js';

interface Link {
	from: number;
	to: number;
	weight: number;
	forwards?: number;
	/** A forward route into a Newsmix channel, not a citation. */
	route?: boolean;
}

/** How much a citation from a channel counts, by its audience. Logarithmic:
 * 1k subscribers ≈ 3, 10k ≈ 4, 100k ≈ 5, 1M ≈ 6 - a million-strong channel
 * weighs about twice a 10k one instead of a hundred times. Factors are centred
 * on the median known channel and clamped, and a missing audience gets that
 * median, so an unknown figure never silently down-ranks a source. Pure. */
export function reachFactors(
	subscribers: Map<number, number | null | undefined>
): Map<number, number> {
	const raw = new Map<number, number>();
	for (const [id, value] of subscribers) {
		if (value != null && Number.isFinite(value) && value >= 0) {
			raw.set(id, Math.log10(10 + value));
		}
	}
	const known = [...raw.values()].toSorted((a, b) => a - b);
	const middle = known.length / 2;
	const median = !known.length
		? 1
		: known.length % 2
			? known[(known.length - 1) / 2]
			: (known[middle - 1] + known[middle]) / 2;
	const factors = new Map<number, number>();
	for (const id of subscribers.keys()) {
		const factor = (raw.get(id) ?? median) / median;
		factors.set(id, Math.min(4, Math.max(0.25, factor)));
	}
	return factors;
}

/** Weighted PageRank, scaled so the top node is 100. `reach` multiplies how
 * much rank a channel passes on per citation, so links from big channels count
 * more; the flow is renormalised each round, since scaling one source's edges
 * alone would cancel out in the out-degree. Pure. */
export function influence(
	ids: number[],
	links: Link[],
	damping = 0.85,
	rounds = 50,
	reach?: Map<number, number>
) {
	const n = ids.length;
	const result = new Map<number, number>();
	if (!n) return result;
	const index = new Map(ids.map((id, i) => [id, i]));
	const factor = (i: number) => (reach ? Math.min(4, Math.max(0.25, reach.get(ids[i]) ?? 1)) : 1);
	const outWeight = new Float64Array(n);
	for (const link of links) {
		const from = index.get(link.from);
		if (from !== undefined && index.has(link.to)) outWeight[from] += link.weight;
	}
	let rank = new Float64Array(n).fill(1 / n);
	for (let round = 0; round < rounds; round++) {
		const next = new Float64Array(n);
		let dangling = 0;
		for (let i = 0; i < n; i++) if (!outWeight[i]) dangling += rank[i];
		for (const link of links) {
			const from = index.get(link.from);
			const to = index.get(link.to);
			if (from === undefined || to === undefined) continue;
			next[to] += (damping * rank[from] * link.weight * factor(from)) / outWeight[from];
		}
		const base = (1 - damping) / n + (damping * dangling) / n;
		for (let i = 0; i < n; i++) next[i] += base;
		if (reach) {
			const total = next.reduce((sum, value) => sum + value, 0);
			if (total > 0) for (let i = 0; i < n; i++) next[i] /= total;
		}
		rank = next;
	}
	const max = Math.max(...rank);
	const min = Math.min(...rank);
	ids.forEach((id, i) =>
		result.set(id, max > min ? Math.round(((rank[i] - min) / (max - min)) * 100) : 0)
	);
	return result;
}

/** Build the view from the channel index. Pure apart from the inputs; avatars
 * are left null for the caller to fill in. */
export function buildNetworkView(index: ChannelIndex): NetworkMap {
	// Channels outside the catalogue (known only from links) are not in the
	// index; they get a minimal entry so the map can still draw them.
	const extra: IndexEntry[] = [];
	for (const row of index.graph.channels) {
		const channelId = Number(row.channelId);
		if (!Number.isFinite(channelId) || index.byId.has(channelId)) continue;
		const name = (row.displayName || row.channelName || String(channelId)).trim();
		const username = row.username?.trim().replace(/^@/, '') || null;
		extra.push({
			row,
			summary: {
				channelId,
				name,
				username,
				region: null,
				regions: [],
				language: null,
				category: null,
				official: false,
				cited: 0,
				posts: 0,
				subscribers: null,
				perDay: null,
				quietSince: null
			},
			avatarFileId: null,
			title: fold(`${name} ${username ?? ''}`),
			haystack: fold(`${name} ${username ?? ''} ${channelId}`)
		});
	}
	const entries = extra.length ? [...index.entries, ...extra] : index.entries;
	const entryById = new Map(index.byId);
	for (const entry of extra) entryById.set(entry.summary.channelId, entry);

	// Channels the collector actually tracks; link-only channels are not in
	// this set even though they are drawn.
	const active = new Set(
		index.graph.channels
			.filter((channel) => channel.tracked !== false)
			.map((channel) => Number(channel.channelId))
	);
	const links: Link[] = index.graph.edges
		.map((edge) => ({
			from: Number(edge.citing_id),
			to: Number(edge.cited_id),
			weight: Number(edge.weight),
			forwards: Number(edge.forwards ?? 0) || 0
		}))
		.filter((link) => link.from !== link.to && link.weight > 0);
	// The Newsmix channels as the output side of the graph: a source that
	// forwards into one links to it. One link per source and channel keeps the
	// map citation-shaped; the forwards stay on the edge for the totals.
	for (const route of index.graph.routes ?? []) {
		const { fromId: from, toId: to, forwards } = route;
		if (from === to || !Number.isFinite(from) || !Number.isFinite(to) || forwards <= 0) continue;
		links.push({ from, to, weight: 1, forwards, route: true });
	}
	/** The Newsmix output channels: always on the map, so the routes stay visible. */
	const destinations = new Set(links.filter((link) => link.route).map((link) => link.to));
	const signals = new Map(
		(index.graph.signals ?? []).map((signal) => [Number(signal.channelId), signal])
	);
	const isActive = (id: number) =>
		active.has(id) || (entryById.get(id)?.row.isActive ?? false) === true;

	const cited = new Map<number, number>();
	const citing = new Map<number, number>();
	/** Weight of links with feed sources, for sources outside the feeds. */
	const withFeeds = new Map<number, number>();
	for (const link of links) {
		cited.set(link.to, (cited.get(link.to) ?? 0) + link.weight);
		citing.set(link.from, (citing.get(link.from) ?? 0) + link.weight);
		if (isActive(link.from)) withFeeds.set(link.to, (withFeeds.get(link.to) ?? 0) + link.weight);
		if (isActive(link.to)) withFeeds.set(link.from, (withFeeds.get(link.from) ?? 0) + link.weight);
	}

	// Channels taking part: linked feed sources, plus sources outside the feeds
	// with a meaningful number of links to feed sources. Ranked by how linked
	// and active they are; outside sources count half.
	const candidates = entries.filter((entry) => {
		const id = entry.summary.channelId;
		if (destinations.has(id)) return true;
		if (!cited.has(id) && !citing.has(id)) return false;
		return isActive(id) || (withFeeds.get(id) ?? 0) >= MIN_OUTSIDE_WEIGHT;
	});
	// Link-only channels are ranked like tracked ones: they are the periphery
	// the map exists to show, and the node cap is the real limit.
	const rankOf = (id: number, posts: number) =>
		((cited.get(id) ?? 0) * 3 + (citing.get(id) ?? 0) + Math.log1p(posts)) *
		(isActive(id) || entryById.get(id)?.row.tracked === false ? 1 : 0.5);
	const sorted = candidates.sort(
		(a, b) =>
			Number(destinations.has(b.summary.channelId)) -
				Number(destinations.has(a.summary.channelId)) ||
			rankOf(b.summary.channelId, b.summary.posts) - rankOf(a.summary.channelId, a.summary.posts) ||
			a.summary.channelId - b.summary.channelId
	);
	// Reserve slots for link-only channels, so the node cap cannot squeeze the
	// untracked periphery out entirely.
	const isLinkOnly = (entry: IndexEntry) =>
		!destinations.has(entry.summary.channelId) && entry.row.tracked === false;
	const reserved = sorted.filter(isLinkOnly).slice(0, MAX_UNTRACKED);
	const reservedIds = new Set(reserved.map((entry) => entry.summary.channelId));
	const ranked = [
		...reserved,
		...sorted.filter((entry) => !reservedIds.has(entry.summary.channelId))
	].slice(0, MAX_NODES);
	const ranks = new Set(ranked.map((entry) => entry.summary.channelId));
	const kept = links
		.filter((link) => ranks.has(link.from) && ranks.has(link.to))
		.sort(
			(a, b) =>
				Number(b.route ?? false) - Number(a.route ?? false) ||
				b.weight - a.weight ||
				a.from - b.from ||
				a.to - b.to
		)
		.slice(0, MAX_EDGES);
	// Drop channels left without any link among the ones shown.
	const linked = new Set(kept.flatMap((link) => [link.from, link.to]));
	const chosen = ranked.filter((entry) => linked.has(entry.summary.channelId));
	const ids = chosen.map((entry) => entry.summary.channelId);

	const citations = kept.filter((link) => !link.route);

	const keptCited = new Map<number, number>();
	const keptCiting = new Map<number, number>();
	const citedBy = new Map<number, Set<number>>();
	for (const link of kept) {
		keptCited.set(link.to, (keptCited.get(link.to) ?? 0) + link.weight);
		if (!link.route) keptCiting.set(link.from, (keptCiting.get(link.from) ?? 0) + link.weight);
		if (!citedBy.has(link.to)) citedBy.set(link.to, new Set());
		citedBy.get(link.to)!.add(link.from);
	}

	const subscribers = new Map(
		ids.map((id) => [
			id,
			entryById.get(id)?.summary.subscribers ?? rates(signals.get(id))?.subscribers ?? null
		])
	);
	const rank = influence(ids, citations, 0.85, 50, reachFactors(subscribers));
	const { of: communityOf, count } = detectCommunities(
		ids.filter((id) => !destinations.has(id)),
		citations
	);
	const maxSubscribers = Math.max(0, ...[...subscribers.values()].map((value) => value ?? 0));
	// One layout serves both sizings: each bubble gets room for its larger size.
	const radius = new Map(
		ids.map((id) => [
			id,
			Math.max(bubbleRadius(subscribers.get(id), maxSubscribers), bubbleRadius(rank.get(id), 100))
		])
	);
	const { positions, bounds } = packBubbles(
		ids.map((id) => ({ id, r: radius.get(id)!, community: communityOf.get(id) ?? -1 })),
		kept
	);

	const nodes: NetworkNode[] = chosen.map((entry) => {
		const id = entry.summary.channelId;
		const position = positions.get(id) ?? { x: 0, y: 0 };
		const measured = rates(signals.get(id));
		return {
			id,
			name: entry.summary.name,
			username: entry.summary.username,
			region: entry.summary.region,
			regions: entry.summary.regions,
			language: entry.summary.language,
			category: entry.summary.category,
			official: entry.summary.official,
			avatar: null,
			inFeeds: isActive(id),
			tracked: entry.row.tracked !== false,
			posts: entry.summary.posts,
			cited: keptCited.get(id) ?? 0,
			citing: keptCiting.get(id) ?? 0,
			citedBy: citedBy.get(id)?.size ?? 0,
			influence: rank.get(id) ?? 0,
			reliability: score(entry.row.reliability),
			corroborated: measured?.corroborated ?? null,
			original: measured?.original ?? null,
			subscribers: measured?.subscribers ?? null,
			community: communityOf.get(id) ?? -1,
			...position
		};
	});

	const communities: NetworkCommunity[] = Array.from({ length: count }, (_, id) => {
		const members = nodes.filter((node) => node.community === id);
		const lead = members.toSorted(
			(a, b) => b.influence - a.influence || b.cited - a.cited || a.id - b.id
		)[0];
		const circles = members.map((node) => ({ x: node.x, y: node.y, r: radius.get(node.id)! }));
		const padding = GAP * 3;
		const top = Math.min(...circles.map((circle) => circle.y - circle.r)) - padding;
		const memberIds = new Set(members.map((node) => node.id));
		return {
			id,
			lead: lead.id,
			size: members.length,
			internal: citations
				.filter((link) => memberIds.has(link.from) && memberIds.has(link.to))
				.reduce((sum, link) => sum + link.weight, 0),
			path: blobPath(circles, padding),
			labelX: Math.round(members.reduce((sum, node) => sum + node.x, 0) / members.length),
			labelY: Math.round(top - 4)
		};
	});

	const forwards = links.reduce((sum, link) => sum + (link.forwards ?? 0), 0);
	return {
		nodes,
		edges: kept.map((link) => [link.from, link.to, link.weight, link.forwards ?? 0]),
		communities,
		bounds,
		hubs: ids.filter((id) => destinations.has(id)),
		// The routes come first, see the order of `kept`.
		routes: kept.length - citations.length,
		totals: {
			channels: active.size,
			links: links.length,
			// A route is a forward, never a mention, whatever its weight.
			mentions: links.reduce(
				(sum, link) => sum + (link.route ? 0 : link.weight - (link.forwards ?? 0)),
				0
			),
			forwards
		}
	};
}
