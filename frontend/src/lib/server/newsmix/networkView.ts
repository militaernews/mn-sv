/** The Newsmix network view: which tracked channels link to which, laid out
 * once on the server so the browser only draws.
 *
 * A link counts the forwards and `t.me/…` mentions from one tracked channel to
 * another. Influence is a PageRank over those links: a link from a channel that
 * is itself often linked weighs more, similar to TGStat's citation index. */
import { rates, score } from '#lib/newsmix/reliability.js';
import type { NetworkEdge, NetworkNode, NetworkView } from '#lib/newsmix/types.js';
import type { ChannelIndex } from './channels.js';

/** Largest number of channels and links sent to the browser. */
export const MAX_NODES = 160;
export const MAX_EDGES = 900;
/** Layout canvas, in SVG units. */
export const SIZE = 1000;

export type { NetworkEdge, NetworkNode, NetworkView } from '#lib/newsmix/types.js';

interface Link {
	from: number;
	to: number;
	weight: number;
	forwards?: number;
}

/** Weighted PageRank, scaled so the top node is 100. Pure. */
export function influence(ids: number[], links: Link[], damping = 0.85, rounds = 50) {
	const n = ids.length;
	const result = new Map<number, number>();
	if (!n) return result;
	const index = new Map(ids.map((id, i) => [id, i]));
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
			next[to] += (damping * rank[from] * link.weight) / outWeight[from];
		}
		const base = (1 - damping) / n + (damping * dangling) / n;
		for (let i = 0; i < n; i++) next[i] += base;
		rank = next;
	}
	const max = Math.max(...rank);
	const min = Math.min(...rank);
	ids.forEach((id, i) =>
		result.set(id, max > min ? Math.round(((rank[i] - min) / (max - min)) * 100) : 0)
	);
	return result;
}

/** A stable pseudo-random number in [0, 1) for `seed`. */
function noise(seed: number): number {
	const x = Math.sin(seed * 12.9898) * 43758.5453;
	return x - Math.floor(x);
}

/** Force-directed layout with one gravity well per group, so channels of the
 * same region cluster together. Deterministic and pure. */
export function layout(
	nodes: { id: number; group: string }[],
	links: Link[],
	{ size = SIZE, rounds = 260 } = {}
): Map<number, { x: number; y: number }> {
	const n = nodes.length;
	const positions = new Map<number, { x: number; y: number }>();
	if (!n) return positions;
	const center = size / 2;
	const margin = size * 0.05;

	// Group wells on a ring, largest groups first.
	const sizes = new Map<string, number>();
	for (const node of nodes) sizes.set(node.group, (sizes.get(node.group) ?? 0) + 1);
	const groups = [...sizes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	const wells = new Map<string, { x: number; y: number }>();
	groups.forEach(([group], i) => {
		if (groups.length === 1) return wells.set(group, { x: center, y: center });
		const angle = (i / groups.length) * Math.PI * 2 - Math.PI / 2;
		const ring = size * 0.3;
		wells.set(group, { x: center + Math.cos(angle) * ring, y: center + Math.sin(angle) * ring });
	});

	const x = new Float64Array(n);
	const y = new Float64Array(n);
	const index = new Map(nodes.map((node, i) => [node.id, i]));
	nodes.forEach((node, i) => {
		const well = wells.get(node.group)!;
		x[i] = well.x + (noise(node.id) - 0.5) * size * 0.2;
		y[i] = well.y + (noise(node.id + 7) - 0.5) * size * 0.2;
	});
	const pairs = links
		.map((link) => ({ a: index.get(link.from), b: index.get(link.to), w: link.weight }))
		.filter(
			(pair): pair is { a: number; b: number; w: number } =>
				pair.a !== undefined && pair.b !== undefined && pair.a !== pair.b
		);

	const k = Math.sqrt((size * size) / n) * 0.55;
	const dx = new Float64Array(n);
	const dy = new Float64Array(n);
	for (let round = 0; round < rounds; round++) {
		const temperature = (size / 12) * (1 - round / rounds) + 0.5;
		dx.fill(0);
		dy.fill(0);
		for (let i = 0; i < n; i++) {
			for (let j = i + 1; j < n; j++) {
				let ddx = x[i] - x[j];
				let ddy = y[i] - y[j];
				let distance = Math.hypot(ddx, ddy);
				if (distance < 0.01) {
					ddx = noise(i * 31 + j) - 0.5;
					ddy = noise(j * 17 + i) - 0.5;
					distance = Math.hypot(ddx, ddy) || 0.01;
				}
				const force = (k * k) / distance;
				dx[i] += (ddx / distance) * force;
				dy[i] += (ddy / distance) * force;
				dx[j] -= (ddx / distance) * force;
				dy[j] -= (ddy / distance) * force;
			}
		}
		for (const { a, b, w } of pairs) {
			const ddx = x[a] - x[b];
			const ddy = y[a] - y[b];
			const distance = Math.hypot(ddx, ddy) || 0.01;
			const force = ((distance * distance) / k) * (0.4 + Math.log1p(w) * 0.25);
			dx[a] -= (ddx / distance) * force;
			dy[a] -= (ddy / distance) * force;
			dx[b] += (ddx / distance) * force;
			dy[b] += (ddy / distance) * force;
		}
		nodes.forEach((node, i) => {
			const well = wells.get(node.group)!;
			dx[i] += (well.x - x[i]) * 0.3;
			dy[i] += (well.y - y[i]) * 0.3;
			const length = Math.hypot(dx[i], dy[i]) || 1;
			const step = Math.min(length, temperature);
			x[i] = Math.min(size - margin, Math.max(margin, x[i] + (dx[i] / length) * step));
			y[i] = Math.min(size - margin, Math.max(margin, y[i] + (dy[i] / length) * step));
		});
	}
	nodes.forEach((node, i) => positions.set(node.id, { x: Math.round(x[i]), y: Math.round(y[i]) }));
	return positions;
}

/** Build the view from the channel index. Pure apart from the inputs. */
export function buildNetworkView(index: ChannelIndex): NetworkView {
	const active = new Set(index.graph.channels.map((channel) => Number(channel.channelId)));
	const links: Link[] = index.graph.edges
		.map((edge) => ({
			from: Number(edge.citing_id),
			to: Number(edge.cited_id),
			weight: Number(edge.weight),
			forwards: Number(edge.forwards ?? 0) || 0
		}))
		.filter((link) => link.from !== link.to && link.weight > 0);
	const signals = new Map(
		(index.graph.signals ?? []).map((signal) => [Number(signal.channelId), signal])
	);

	const cited = new Map<number, number>();
	const citing = new Map<number, number>();
	const citedBy = new Map<number, number>();
	for (const link of links) {
		cited.set(link.to, (cited.get(link.to) ?? 0) + link.weight);
		citing.set(link.from, (citing.get(link.from) ?? 0) + link.weight);
		citedBy.set(link.to, (citedBy.get(link.to) ?? 0) + 1);
	}

	// Channels taking part in the network: active sources plus anything they cite
	// that is tracked, ranked by how connected and active they are.
	const candidates = index.entries.filter(
		(entry) =>
			active.has(entry.summary.channelId) ||
			cited.has(entry.summary.channelId) ||
			citing.has(entry.summary.channelId)
	);
	const weight = (id: number, posts: number) =>
		(cited.get(id) ?? 0) * 3 + (citing.get(id) ?? 0) + Math.log1p(posts);
	const chosen = candidates
		.sort(
			(a, b) =>
				weight(b.summary.channelId, b.summary.posts) -
					weight(a.summary.channelId, a.summary.posts) || a.summary.channelId - b.summary.channelId
		)
		.slice(0, MAX_NODES);
	const ids = new Set(chosen.map((entry) => entry.summary.channelId));
	const kept = links
		.filter((link) => ids.has(link.from) && ids.has(link.to))
		.sort((a, b) => b.weight - a.weight || a.from - b.from || a.to - b.to)
		.slice(0, MAX_EDGES);

	const rank = influence([...ids], kept);
	const positions = layout(
		chosen.map((entry) => ({ id: entry.summary.channelId, group: entry.summary.region ?? '' })),
		kept
	);
	const nodes: NetworkNode[] = chosen.map((entry) => {
		const id = entry.summary.channelId;
		const position = positions.get(id) ?? { x: SIZE / 2, y: SIZE / 2 };
		const measured = rates(signals.get(id));
		return {
			id,
			name: entry.summary.name,
			username: entry.summary.username,
			region: entry.summary.region,
			language: entry.summary.language,
			posts: entry.summary.posts,
			cited: cited.get(id) ?? 0,
			citing: citing.get(id) ?? 0,
			citedBy: citedBy.get(id) ?? 0,
			influence: rank.get(id) ?? 0,
			reliability: score(entry.row.reliability),
			corroborated: measured?.corroborated ?? null,
			original: measured?.original ?? null,
			subscribers: measured?.subscribers ?? null,
			...position
		};
	});
	const forwards = links.reduce((sum, link) => sum + (link.forwards ?? 0), 0);
	return {
		nodes,
		edges: kept.map((link) => [link.from, link.to, link.weight, link.forwards ?? 0]),
		totals: {
			channels: active.size,
			links: links.length,
			mentions: links.reduce((sum, link) => sum + link.weight, 0) - forwards,
			forwards
		}
	};
}
