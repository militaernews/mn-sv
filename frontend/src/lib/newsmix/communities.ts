/** Community detection for the Newsmix citation network: channels that forward
 * or mention each other a lot end up in the same community.
 *
 * Louvain modularity optimisation on the symmetrised link weights (a→b plus
 * b→a). Deterministic: nodes are visited in id order and ties keep the current
 * community, so the same graph always gives the same communities. Pure. */

export interface WeightedLink {
	from: number;
	to: number;
	weight: number;
}

/** Undirected weights keyed by the lower id, then the higher one. Self links are dropped. */
export function symmetrise(links: WeightedLink[]): Map<number, Map<number, number>> {
	const pairs = new Map<number, Map<number, number>>();
	for (const { from, to, weight } of links) {
		if (from === to || !(weight > 0)) continue;
		const a = Math.min(from, to);
		const b = Math.max(from, to);
		let row = pairs.get(a);
		if (!row) pairs.set(a, (row = new Map()));
		row.set(b, (row.get(b) ?? 0) + weight);
	}
	return pairs;
}

type Adjacency = Map<number, number>[];

/** One Louvain level: move nodes between communities while modularity grows.
 * Returns each node's community (renumbered 0…k-1) and whether anything moved. */
function moveNodes(adjacency: Adjacency, resolution: number) {
	const n = adjacency.length;
	const degree = adjacency.map((row) => {
		let sum = 0;
		for (const weight of row.values()) sum += weight;
		return sum;
	});
	const total = degree.reduce((sum, value) => sum + value, 0);
	const community = Array.from({ length: n }, (_, i) => i);
	const tot = Float64Array.from(degree);
	let moved = false;
	if (!total) return { community, count: n, moved };

	for (let pass = 0; pass < 50; pass++) {
		let changed = false;
		for (let i = 0; i < n; i++) {
			const own = community[i];
			const towards = new Map<number, number>();
			for (const [j, weight] of adjacency[i]) {
				if (j === i) continue;
				towards.set(community[j], (towards.get(community[j]) ?? 0) + weight);
			}
			tot[own] -= degree[i];
			const gain = (c: number) => (towards.get(c) ?? 0) - (resolution * tot[c] * degree[i]) / total;
			let best = own;
			let bestGain = gain(own);
			// Visit candidate communities in ascending order for determinism.
			for (const c of [...towards.keys()].sort((a, b) => a - b)) {
				const value = gain(c);
				if (value > bestGain + 1e-12) {
					best = c;
					bestGain = value;
				}
			}
			tot[best] += degree[i];
			if (best !== own) {
				community[i] = best;
				changed = true;
				moved = true;
			}
		}
		if (!changed) break;
	}
	const renumber = new Map<number, number>();
	for (const c of community) if (!renumber.has(c)) renumber.set(c, renumber.size);
	return { community: community.map((c) => renumber.get(c)!), count: renumber.size, moved };
}

/** Collapse each community into one node; internal weight becomes a self loop. */
function aggregate(adjacency: Adjacency, community: number[], count: number): Adjacency {
	const next: Adjacency = Array.from({ length: count }, () => new Map());
	adjacency.forEach((row, i) => {
		for (const [j, weight] of row) {
			const a = community[i];
			const b = community[j];
			next[a].set(b, (next[a].get(b) ?? 0) + weight);
		}
	});
	return next;
}

export interface Communities {
	/** Community index per node id; 0 is the largest community. Nodes without
	 * any partner in their community get -1 ("loosely linked"). */
	of: Map<number, number>;
	/** Number of communities (indices 0…count-1). */
	count: number;
}

/** Louvain communities of `ids` over `links`. Communities are numbered by
 * size, then by total link weight, then by smallest member id. */
export function detectCommunities(
	ids: number[],
	links: WeightedLink[],
	{ resolution = 1 } = {}
): Communities {
	const order = [...new Set(ids)].sort((a, b) => a - b);
	const index = new Map(order.map((id, i) => [id, i]));
	let adjacency: Adjacency = order.map(() => new Map());
	for (const [a, row] of symmetrise(links)) {
		const i = index.get(a);
		if (i === undefined) continue;
		for (const [b, weight] of row) {
			const j = index.get(b);
			if (j === undefined) continue;
			adjacency[i].set(j, (adjacency[i].get(j) ?? 0) + weight);
			adjacency[j].set(i, (adjacency[j].get(i) ?? 0) + weight);
		}
	}
	const strength = adjacency.map((row) => [...row.values()].reduce((sum, w) => sum + w, 0));

	// membership[i] = community of original node i at the current level.
	let membership = order.map((_, i) => i);
	for (let level = 0; level < 20; level++) {
		const { community, count, moved } = moveNodes(adjacency, resolution);
		membership = membership.map((c) => community[c]);
		if (!moved) break;
		adjacency = aggregate(adjacency, community, count);
	}

	// Group, drop singletons, and number by size.
	const groups = new Map<number, number[]>();
	membership.forEach((c, i) => {
		if (!groups.has(c)) groups.set(c, []);
		groups.get(c)!.push(i);
	});
	const weightOf = (members: number[]) => members.reduce((sum, i) => sum + strength[i], 0);
	const ranked = [...groups.values()]
		.filter((members) => members.length > 1)
		.sort((a, b) => b.length - a.length || weightOf(b) - weightOf(a) || order[a[0]] - order[b[0]]);
	const of = new Map<number, number>(order.map((id) => [id, -1]));
	ranked.forEach((members, c) => {
		for (const i of members) of.set(order[i], c);
	});
	return { of, count: ranked.length };
}

/** Newman modularity of a partition (−0.5…1; higher = denser communities). */
export function modularity(of: Map<number, number>, links: WeightedLink[]): number {
	const degree = new Map<number, number>();
	let total = 0;
	let inside = 0;
	for (const [a, row] of symmetrise(links)) {
		for (const [b, weight] of row) {
			degree.set(a, (degree.get(a) ?? 0) + weight);
			degree.set(b, (degree.get(b) ?? 0) + weight);
			total += weight;
			const ca = of.get(a);
			if (ca !== undefined && ca >= 0 && ca === of.get(b)) inside += weight;
		}
	}
	if (!total) return 0;
	const sums = new Map<string, number>();
	for (const [id, value] of degree) {
		const c = of.get(id) ?? -1;
		// Loose nodes are their own community.
		const key = c >= 0 ? `c${c}` : `n${id}`;
		sums.set(key, (sums.get(key) ?? 0) + value);
	}
	let expected = 0;
	for (const value of sums.values()) expected += (value / (2 * total)) ** 2;
	return inside / total - expected;
}
