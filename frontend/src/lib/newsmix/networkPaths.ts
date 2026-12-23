/** How two channels hang together: the shortest chain of citations from one to the other,
 * and other ways that share no channel with the first. */
import type { NetworkEdge } from './types.js';

export interface ChainStep {
	from: number;
	to: number;
	/** How often `from` cites `to`, and `to` cites `from`. */
	forth: number;
	back: number;
}

export interface Chain {
	/** The channels in order, both ends included. */
	ids: number[];
	steps: ChainStep[];
}

type Weights = Map<number, Map<number, number>>;

const add = (weights: Weights, a: number, b: number, weight: number) => {
	if (!weights.has(a)) weights.set(a, new Map());
	weights.get(a)!.set(b, (weights.get(a)!.get(b) ?? 0) + weight);
};

/** Chains from `start` to `goal`, the shortest first. Who cites whom does not matter for the
 * way, only for what each step says. Of equally short chains the one whose weakest link is
 * strongest wins. Every further chain avoids the channels between the ends of those before. */
export function chainsBetween(
	edges: NetworkEdge[],
	start: number,
	goal: number,
	limit = 4
): Chain[] {
	if (start === goal) return [];
	const cites: Weights = new Map();
	const near: Weights = new Map();
	for (const [from, to, weight] of edges) {
		if (from === to) continue;
		add(cites, from, to, weight);
		add(near, from, to, weight);
		add(near, to, from, weight);
	}
	const found: Chain[] = [];
	const used = new Set<number>();
	let direct = true;
	while (found.length < limit) {
		const ids = shortest(near, start, goal, used, direct);
		if (!ids) break;
		found.push({
			ids,
			steps: ids.slice(1).map((to, i) => ({
				from: ids[i],
				to,
				forth: cites.get(ids[i])?.get(to) ?? 0,
				back: cites.get(to)?.get(ids[i]) ?? 0
			}))
		});
		if (ids.length === 2) direct = false;
		else for (const id of ids.slice(1, -1)) used.add(id);
	}
	return found;
}

interface Reached {
	/** The weakest link on the way here, and all links together. */
	weakest: number;
	sum: number;
	via: number;
}

/** Above 0 when `a` is the better way to a channel. Ties go to the lower id, so the same
 * network always gives the same chain. */
const compare = (a: Reached, b: Reached) => a.weakest - b.weakest || a.sum - b.sum || b.via - a.via;

function shortest(
	near: Weights,
	start: number,
	goal: number,
	used: Set<number>,
	direct: boolean
): number[] | null {
	const reached = new Map<number, Reached>([[start, { weakest: Infinity, sum: 0, via: start }]]);
	let layer = [start];
	// One ring of neighbours after the other, so the first time the goal comes up is the shortest.
	while (layer.length) {
		const next = new Map<number, Reached>();
		for (const id of layer) {
			const { weakest, sum } = reached.get(id)!;
			for (const [other, weight] of near.get(id) ?? []) {
				if (reached.has(other) || used.has(other)) continue;
				if (!direct && id === start && other === goal) continue;
				const here = { weakest: Math.min(weakest, weight), sum: sum + weight, via: id };
				const known = next.get(other);
				if (!known || compare(here, known) > 0) next.set(other, here);
			}
		}
		for (const [id, value] of next) reached.set(id, value);
		if (next.has(goal)) {
			const ids = [goal];
			while (ids[0] !== start) ids.unshift(reached.get(ids[0])!.via);
			return ids;
		}
		layer = [...next.keys()];
	}
	return null;
}
