/** Two channels side by side: their figures with the place among all channels, how they are
 *  connected, and what to compare when a side is still empty. */
import {
	matchesFor,
	pairLinks,
	rankOf,
	startingPairs,
	VERSUS_KEYS,
	type PairLinks,
	type VersusKey,
	type VersusRow
} from '#lib/newsmix/compare.js';
import { rates, score } from '#lib/newsmix/reliability.js';
import type { ChannelSummary } from '#lib/newsmix/types.js';
import { summarise, type ChannelIndex, type IndexEntry } from './channels.js';
import type { EngagementRank } from './newsmixApi.js';

/** What everybody may see. The rest belongs to the channel pages and needs the same pass. */
export const OPEN_FIGURES: readonly VersusKey[] = ['subscribers', 'cited', 'posts'];

type Figures = Record<VersusKey, number | null>;
export type Source = Pick<ChannelIndex, 'entries' | 'graph'>;
type Reactions = Pick<EngagementRank, 'channelId' | 'err' | 'er'>;

/** Every figure of every channel. */
export function allFigures(index: Source, reactions: readonly Reactions[]): Map<number, Figures> {
	const signals = new Map(
		(index.graph.signals ?? []).map((row) => [Number(row.channelId), rates(row)])
	);
	const engagement = new Map(reactions.map((row) => [row.channelId, row]));
	const citing = new Map<number, Set<number>>();
	for (const edge of index.graph.edges) {
		const from = Number(edge.citing_id);
		const to = Number(edge.cited_id);
		if (from === to) continue;
		citing.set(to, (citing.get(to) ?? new Set()).add(from));
	}
	return new Map(
		index.entries.map(({ row, summary }) => {
			const id = summary.channelId;
			const signal = signals.get(id);
			return [
				id,
				{
					subscribers: summary.subscribers,
					cited: summary.cited,
					citing: citing.get(id)?.size ?? 0,
					err: engagement.get(id)?.err ?? null,
					er: engagement.get(id)?.er ?? null,
					perDay: summary.perDay,
					posts: summary.posts,
					original: signal?.original ?? null,
					corroborated: signal?.corroborated ?? null,
					sourced: signal?.sourced ?? null,
					score: score(row.reliability)
				}
			];
		})
	);
}

/** The figures of two channels with their places. Figures neither of them has are left out. */
export function versusRows(
	index: Source,
	reactions: readonly Reactions[],
	a: number,
	b: number,
	keys: readonly VersusKey[] = VERSUS_KEYS
): VersusRow[] {
	const figures = allFigures(index, reactions);
	const ofA = figures.get(a);
	const ofB = figures.get(b);
	if (!ofA || !ofB) return [];
	return keys
		.filter((key) => ofA[key] != null || ofB[key] != null)
		.map((key) => {
			const all = [...figures.values()].map((row) => row[key]);
			const rankA = rankOf(ofA[key], all);
			const rankB = rankOf(ofB[key], all);
			return {
				key,
				a: ofA[key],
				b: ofB[key],
				placeA: rankA?.rank ?? null,
				placeB: rankB?.rank ?? null,
				of: rankA?.total ?? rankB?.total ?? 0
			};
		});
}

const entriesOf = (index: ChannelIndex, ids: readonly number[]): IndexEntry[] =>
	ids.map((id) => index.byId.get(id)).filter((entry) => entry !== undefined);

/** Channels named as citing both sides. */
const SHARED = 12;

export interface Connection extends Omit<PairLinks, 'shared'> {
	shared: { channel: ChannelSummary; citations: number }[];
}

/** Who cites whom, and the channels that cite both. */
export async function connection(index: ChannelIndex, a: number, b: number): Promise<Connection> {
	const links = pairLinks(index.graph.edges, a, b);
	const citations = new Map(links.shared.map((row) => [row.channelId, row.citations]));
	const channels = await summarise(entriesOf(index, [...citations.keys()]).slice(0, SHARED));
	return {
		...links,
		shared: channels.map((channel) => ({
			channel,
			citations: citations.get(channel.channelId) ?? 0
		}))
	};
}

/** Channels worth putting next to `picked`. */
export function opponents(index: ChannelIndex, picked: IndexEntry, limit = 6) {
	const all = index.entries.map((entry) => entry.summary);
	const matches = matchesFor(picked.summary, all, limit);
	return summarise(
		entriesOf(
			index,
			matches.map((channel) => channel.channelId)
		)
	);
}

export interface Start {
	region: string;
	a: ChannelSummary;
	b: ChannelSummary;
}

/** Pairs to begin with, one per country. */
export async function starts(index: ChannelIndex, limit = 6): Promise<Start[]> {
	const pairs = startingPairs(
		index.entries.map((entry) => entry.summary),
		limit
	);
	const channels = await summarise(
		entriesOf(
			index,
			pairs.flatMap((pair) => [pair.a.channelId, pair.b.channelId])
		)
	);
	return pairs.map(({ region }, i) => ({
		region,
		a: channels[i * 2],
		b: channels[i * 2 + 1]
	}));
}
