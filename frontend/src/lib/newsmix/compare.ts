/** Where one channel's figure sits among all channels (higher is better). */
export interface Rank {
	/** 1 is the best value. */
	rank: number;
	/** Channels with a comparable value. */
	total: number;
	/** Share of channels this one beats, 0..100, rounded. */
	topShare: number;
	/** How this value sits against the median: better, worse or level. */
	verdict: 'better' | 'worse' | 'level';
}

/** One figure ranked twice: among all channels and among the channel's language. */
export interface RankPair {
	global: Rank | null;
	language: Rank | null;
}

/** Rank `value` among all peers and among the same-language ones. A language
 * percentile only appears once there are `minPeers` channels to compare with. */
export function rankPair(
	value: number | null | undefined,
	all: (number | null | undefined)[],
	language: (number | null | undefined)[],
	minPeers = 3
): RankPair {
	return {
		global: rankOf(value, all),
		language: language.length >= minPeers ? rankOf(value, language) : null
	};
}

/** Which side wins a figure: 'a', 'b', 'tie', or null when either side is missing. */
export function duel(
	a: number | null | undefined,
	b: number | null | undefined
): 'a' | 'b' | 'tie' | null {
	if (a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b)) return null;
	if (a === b) return 'tie';
	return a > b ? 'a' : 'b';
}

/** Rank `value` among `values` (which should include it). Null when nothing to compare. */
export function rankOf(
	value: number | null | undefined,
	values: (number | null | undefined)[]
): Rank | null {
	if (value == null || !Number.isFinite(value)) return null;
	const peers = values.filter((v): v is number => v != null && Number.isFinite(v));
	if (!peers.length) return null;
	const rank = 1 + peers.filter((v) => v > value).length;
	const beaten = peers.filter((v) => v < value).length;
	const median = [...peers].sort((a, b) => a - b)[Math.floor(peers.length / 2)];
	const delta = Math.abs(value - median) < 1e-9 ? 0 : value - median;
	return {
		rank,
		total: peers.length,
		topShare: Math.round((beaten / peers.length) * 100),
		verdict: delta > 0 ? 'better' : delta < 0 ? 'worse' : 'level'
	};
}
