/** Questions the citation network can answer, each with the channels that answer it.
 *
 * Everything is worked out from the links on the map. Newsmix's own channels only count
 * where the question is about them. */
import type { NetworkMap } from './networkMap.js';
import type { NetworkEdge, NetworkNode } from './types.js';

export const QUESTIONS = ['cited', 'small', 'bridges', 'relays', 'feeds', 'outside'] as const;
export type QuestionId = (typeof QUESTIONS)[number];

export const isQuestion = (value: unknown): value is QuestionId =>
	QUESTIONS.includes(value as QuestionId);

export interface Answer {
	/** The channel. */
	id: number;
	/** The figure the channels are ranked by. */
	value: number;
	/** What puts it into proportion; its meaning is noted at each question. */
	side: number;
}

/** Below this many known audiences "small" means nothing. */
const MIN_AUDIENCES = 8;

/** The channels behind every question, best first. Empty when the data has no answer. */
export function answers(map: NetworkMap, limit = 8): Record<QuestionId, Answer[]> {
	const hubs = new Set(map.hubs);
	const sources = map.nodes.filter((node) => !hubs.has(node.id));
	const citations = map.edges.slice(map.routes);
	const routes = map.edges.slice(0, map.routes);
	const top = (list: Answer[]) =>
		list
			.filter((entry) => entry.value > 0)
			.sort((a, b) => b.value - a.value || b.side - a.side || a.id - b.id)
			.slice(0, limit);

	/** Channels that cite it · how often altogether. */
	const cited = (list: NetworkNode[]) =>
		top(list.map((node) => ({ id: node.id, value: node.citedBy, side: node.cited })));

	const audiences = sources
		.flatMap((node) => (node.subscribers == null ? [] : [node.subscribers]))
		.sort((a, b) => a - b);
	const middle = audiences[Math.floor((audiences.length - 1) / 2)];
	/** Channels that cite it · its subscribers. Fewer subscribers win a draw. */
	const small =
		audiences.length < MIN_AUDIENCES
			? []
			: sources
					.filter((node) => (node.subscribers ?? Infinity) <= middle && node.citedBy > 1)
					.map((node) => ({ id: node.id, value: node.citedBy, side: node.subscribers! }))
					.sort((a, b) => b.value - a.value || a.side - b.side || a.id - b.id)
					.slice(0, limit);

	/** Share of the shortest chains that run through it, in per cent · communities it links to. */
	const through = passing(
		sources.map((node) => node.id),
		citations
	);
	const others = otherCommunities(sources, citations);
	const bridges = top(
		sources.map(({ id }) => ({
			id,
			value: Math.round((through.get(id) ?? 0) * 1000) / 10,
			side: others.get(id) ?? 0
		}))
	);

	/** How often it cites others · how many channels it cites. */
	const partners = new Map<number, Set<number>>();
	for (const [from, to] of citations) {
		if (!partners.has(from)) partners.set(from, new Set());
		partners.get(from)!.add(to);
	}
	const relays = top(
		sources.map(({ id, citing }) => ({ id, value: citing, side: partners.get(id)?.size ?? 0 }))
	);

	/** Sources forwarded into it · posts forwarded. */
	const fed = new Map<number, Answer>(map.hubs.map((id) => [id, { id, value: 0, side: 0 }]));
	for (const [, to, , forwards] of routes) {
		const entry = fed.get(to);
		if (!entry) continue;
		entry.value++;
		entry.side += forwards;
	}

	return {
		cited: cited(sources),
		small,
		bridges,
		relays,
		feeds: top([...fed.values()]),
		outside: cited(sources.filter((node) => !node.tracked || !node.inFeeds))
	};
}

/** For each channel the share (0 to 1) of the shortest chains between two others that run
 * through it, whoever cites whom. Betweenness after Brandes, over links without weights. */
export function passing(ids: number[], edges: NetworkEdge[]): Map<number, number> {
	const near = new Map(ids.map((id) => [id, new Set<number>()]));
	for (const [from, to] of edges) {
		if (from === to || !near.has(from) || !near.has(to)) continue;
		near.get(from)!.add(to);
		near.get(to)!.add(from);
	}
	const share = new Map(ids.map((id) => [id, 0]));
	/** Channels that can be reached from each one, itself included. */
	const size = new Map<number, number>();
	for (const start of ids) {
		const order: number[] = [];
		const before = new Map<number, number[]>();
		const ways = new Map([[start, 1]]);
		const distance = new Map([[start, 0]]);
		const queue = [start];
		for (const id of queue) {
			order.push(id);
			for (const other of near.get(id)!) {
				if (!distance.has(other)) {
					distance.set(other, distance.get(id)! + 1);
					queue.push(other);
				}
				if (distance.get(other) !== distance.get(id)! + 1) continue;
				ways.set(other, (ways.get(other) ?? 0) + ways.get(id)!);
				if (!before.has(other)) before.set(other, []);
				before.get(other)!.push(id);
			}
		}
		size.set(start, order.length);
		const carried = new Map<number, number>();
		for (const id of order.toReversed()) {
			for (const previous of before.get(id) ?? []) {
				const part = (ways.get(previous)! / ways.get(id)!) * (1 + (carried.get(id) ?? 0));
				carried.set(previous, (carried.get(previous) ?? 0) + part);
			}
			if (id !== start) share.set(id, share.get(id)! + (carried.get(id) ?? 0));
		}
	}
	// Every chain was counted from both of its ends, hence no division by two on either side.
	for (const id of ids) {
		const pairs = (size.get(id)! - 1) * (size.get(id)! - 2);
		share.set(id, pairs > 0 ? share.get(id)! / pairs : 0);
	}
	return share;
}

/** How many communities besides its own each channel links with. */
export function otherCommunities(nodes: NetworkNode[], edges: NetworkEdge[]): Map<number, number> {
	const of = new Map(nodes.map((node) => [node.id, node.community]));
	const met = new Map<number, Set<number>>();
	const meet = (id: number, other: number) => {
		const community = of.get(other) ?? -1;
		if (community < 0 || community === of.get(id)) return;
		if (!met.has(id)) met.set(id, new Set());
		met.get(id)!.add(community);
	};
	for (const [from, to] of edges) {
		meet(from, to);
		meet(to, from);
	}
	return new Map([...met].map(([id, communities]) => [id, communities.size]));
}

/** What happens inside each community and what crosses its edge, in forwards and mentions. */
export function communityFigures(
	nodes: NetworkNode[],
	edges: NetworkEdge[]
): Map<number, { inside: number; across: number }> {
	const of = new Map(nodes.map((node) => [node.id, node.community]));
	const figures = new Map<number, { inside: number; across: number }>();
	const entry = (id: number) => {
		if (!figures.has(id)) figures.set(id, { inside: 0, across: 0 });
		return figures.get(id)!;
	};
	for (const [from, to, weight] of edges) {
		const a = of.get(from);
		const b = of.get(to);
		if (a === undefined || b === undefined) continue;
		if (a === b) {
			if (a >= 0) entry(a).inside += weight;
			continue;
		}
		if (a >= 0) entry(a).across += weight;
		if (b >= 0) entry(b).across += weight;
	}
	return figures;
}
