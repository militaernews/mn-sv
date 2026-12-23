import type { ChannelSummary } from './types.js';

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
	const median = peers.toSorted((a, b) => a - b)[Math.floor(peers.length / 2)];
	const delta = Math.abs(value - median) < 1e-9 ? 0 : value - median;
	return {
		rank,
		total: peers.length,
		topShare: Math.round((beaten / peers.length) * 100),
		verdict: delta > 0 ? 'better' : delta < 0 ? 'worse' : 'level'
	};
}

/** What two channels are put side by side with, in the order of the page. */
export const VERSUS_KEYS = [
	'subscribers',
	'cited',
	'citing',
	'err',
	'er',
	'perDay',
	'posts',
	'original',
	'corroborated',
	'sourced',
	'score'
] as const;
export type VersusKey = (typeof VERSUS_KEYS)[number];

export interface VersusFigure {
	key: VersusKey;
	a: number | null;
	b: number | null;
}

/** A figure with the place of each side among all channels, 1 being the highest value. */
export interface VersusRow extends VersusFigure {
	placeA: number | null;
	placeB: number | null;
	/** Channels the places are counted among. */
	of: number;
}

/** More posts are no merit, so these figures never count for the verdict. */
export const NEUTRAL: ReadonlySet<VersusKey> = new Set(['perDay', 'posts']);

/** How many times the larger value is of the smaller, or null when that says nothing. */
export function factorOf(a: number | null, b: number | null): number | null {
	if (a == null || b == null) return null;
	const small = Math.min(a, b);
	const large = Math.max(a, b);
	return small > 0 && large > small ? large / small : null;
}

/** Lengths of the two bars, 0..1, measured against the larger value. */
export function versusBars(a: number | null, b: number | null): { a: number; b: number } {
	const most = Math.max(a ?? 0, b ?? 0);
	const share = (value: number | null) => (most > 0 && value ? Math.max(0.01, value / most) : 0);
	return { a: share(a), b: share(b) };
}

export interface Verdict {
	/** Figures each side leads, out of `total` that both have. Draws count for neither. */
	a: number;
	b: number;
	total: number;
	/** The figure with the largest factor between the two, from 1.5 times on. */
	widest: { key: VersusKey; side: 'a' | 'b'; factor: number } | null;
}

export function verdict(figures: readonly VersusFigure[]): Verdict {
	const result: Verdict = { a: 0, b: 0, total: 0, widest: null };
	for (const figure of figures) {
		if (NEUTRAL.has(figure.key)) continue;
		const winner = duel(figure.a, figure.b);
		if (!winner) continue;
		result.total += 1;
		if (winner === 'tie') continue;
		result[winner] += 1;
		// A score from 1 to 5 is an order, not an amount: "four times as much" makes no sense.
		const factor = figure.key === 'score' ? null : factorOf(figure.a, figure.b);
		if (factor && factor >= 1.5 && factor > (result.widest?.factor ?? 0)) {
			result.widest = { key: figure.key, side: winner, factor };
		}
	}
	return result;
}

type Edge = { citing_id: number; cited_id: number; weight: number };

export interface PairLinks {
	/** Citations of one side in the posts of the other. */
	aCitesB: number;
	bCitesA: number;
	/** How many other channels cite only the first, both, or only the second. */
	onlyA: number;
	both: number;
	onlyB: number;
	/** The channels citing both, most citations first. */
	shared: { channelId: number; citations: number }[];
}

/** How two channels are connected in the citation graph. */
export function pairLinks(edges: readonly Edge[], a: number, b: number): PairLinks {
	const toA = new Map<number, number>();
	const toB = new Map<number, number>();
	let aCitesB = 0;
	let bCitesA = 0;
	for (const edge of edges) {
		const from = Number(edge.citing_id);
		const to = Number(edge.cited_id);
		const weight = Number(edge.weight);
		if (from === a && to === b) aCitesB += weight;
		else if (from === b && to === a) bCitesA += weight;
		else if (from === to) continue;
		else if (to === a) toA.set(from, (toA.get(from) ?? 0) + weight);
		else if (to === b) toB.set(from, (toB.get(from) ?? 0) + weight);
	}
	const shared = [...toA.entries()]
		.filter(([id]) => toB.has(id))
		.map(([channelId, count]) => ({ channelId, citations: count + (toB.get(channelId) ?? 0) }))
		.sort((x, y) => y.citations - x.citations || x.channelId - y.channelId);
	return {
		aCitesB,
		bCitesA,
		onlyA: toA.size - shared.length,
		both: shared.length,
		onlyB: toB.size - shared.length,
		shared
	};
}

type Candidate = Pick<
	ChannelSummary,
	'channelId' | 'regions' | 'category' | 'language' | 'subscribers' | 'cited' | 'quietSince'
>;

/** Channels worth comparing with `to`: the same country, kind and language count most, then
 *  the closest audience. Silent channels are left out. */
export function matchesFor<T extends Candidate>(to: T, channels: readonly T[], limit: number): T[] {
	const likeness = (other: T) => {
		const size =
			to.subscribers && other.subscribers
				? Math.abs(Math.log10(other.subscribers / to.subscribers))
				: 1;
		return (
			(other.regions.some((region) => to.regions.includes(region)) ? 2 : 0) +
			(to.category && other.category === to.category ? 2 : 0) +
			(to.language && other.language === to.language ? 1 : 0) -
			Math.min(2, size)
		);
	};
	return channels
		.filter((other) => other.channelId !== to.channelId && !other.quietSince)
		.map((other) => ({ other, like: likeness(other) }))
		.sort((x, y) => y.like - x.like || y.other.cited - x.other.cited)
		.slice(0, limit)
		.map(({ other }) => other);
}

/** Pairs to start with: the two most cited channels of each country, countries with the most
 *  channels first. No channel appears twice. */
export function startingPairs<T extends Candidate>(
	channels: readonly T[],
	limit: number
): { region: string; a: T; b: T }[] {
	const byRegion = new Map<string, T[]>();
	for (const channel of channels) {
		const region = channel.regions[0];
		if (!region || channel.quietSince) continue;
		byRegion.set(region, [...(byRegion.get(region) ?? []), channel]);
	}
	return [...byRegion.entries()]
		.filter(([, list]) => list.length > 1)
		.sort(([, x], [, y]) => y.length - x.length)
		.slice(0, limit)
		.map(([region, list]) => {
			const [a, b] = list.toSorted((x, y) => y.cited - x.cited);
			return { region, a, b };
		});
}

/** One month of both channels; null where a channel was not collected yet or any more. */
export interface PairMonth {
	month: number;
	a: number | null;
	b: number | null;
}

/** Two monthly histories on one time axis. A gap inside a channel's own span is a month
 *  without posts; before its first and after its last month nothing is known. */
export function pairMonths(
	a: readonly { month: number; posts: number }[],
	b: readonly { month: number; posts: number }[]
): PairMonth[] {
	const all = [...a, ...b].map((row) => row.month);
	if (!all.length) return [];
	const reader = (rows: typeof a) => {
		const posts = new Map(rows.map((row) => [row.month, row.posts]));
		const months = rows.map((row) => row.month);
		const first = Math.min(...months);
		const last = Math.max(...months);
		return (month: number) =>
			posts.get(month) ?? (rows.length && month > first && month < last ? 0 : null);
	};
	const ofA = reader(a);
	const ofB = reader(b);
	const months: PairMonth[] = [];
	const end = Math.max(...all);
	const at = new Date(Math.min(...all) * 1000);
	while (at.getTime() / 1000 <= end) {
		const month = at.getTime() / 1000;
		months.push({ month, a: ofA(month), b: ofB(month) });
		at.setUTCMonth(at.getUTCMonth() + 1);
	}
	return months;
}
