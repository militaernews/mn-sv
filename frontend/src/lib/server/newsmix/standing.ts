/** Places of one channel among all channels, among those of its country and in its language,
 *  and what is typical for the figures that have no place on the page. */
import { displayName } from '#lib/newsmix/names.js';
import { regionFlag } from '#lib/newsmix/regions.js';
import {
	SCOPES,
	STANDING_KEYS,
	standingOf,
	type Scope,
	type Standings
} from '#lib/newsmix/standing.js';
import type { IndexEntry } from './channels.js';
import type { EngagementRank } from './newsmixApi.js';
import { allFigures, type Source } from './versus.js';

type Reactions = Pick<EngagementRank, 'channelId' | 'err' | 'er'>;

type Summary = IndexEntry['summary'];

/** Whether `other` runs in the same field as `own`. */
const FIELDS: Record<Scope, (own: Summary, other: Summary) => boolean> = {
	all: () => true,
	region: (own, other) => own.regions.length > 0 && other.regions[0] === own.regions[0],
	language: (own, other) => own.language !== null && other.language === own.language
};

/** Every figure of `entry` with its place in each field that is large enough. */
export function standings(
	index: Source,
	reactions: readonly Reactions[],
	entry: IndexEntry
): Standings {
	const figures = allFigures(index, reactions);
	const own = entry.summary;
	const inField = (scope: Scope) => {
		const field = index.entries.filter(({ summary }) => FIELDS[scope](own, summary));
		return STANDING_KEYS.map((key) =>
			standingOf(
				key,
				own.channelId,
				field.map(({ summary }) => ({
					channelId: summary.channelId,
					name: displayName(summary.name, summary.username, summary.language),
					flag: regionFlag(summary.region),
					value: figures.get(summary.channelId)?.[key] ?? null
				}))
			)
		).filter((standing) => standing !== null);
	};
	return Object.fromEntries(SCOPES.map((scope) => [scope, inField(scope)])) as Standings;
}

const median = (values: readonly (number | null | undefined)[]): number | null => {
	const known = values.filter((value) => value != null).sort((a, b) => a - b);
	return known.length ? known[Math.floor(known.length / 2)] : null;
};

export interface Typical {
	err: number | null;
	err24: number | null;
	er: number | null;
	original: number | null;
	corroborated: number | null;
	sourced: number | null;
}

/** The middle value of all channels, to read one channel's share against. */
export function typical(
	index: Source,
	reactions: readonly (Reactions & Pick<EngagementRank, 'err24'>)[]
): Typical {
	const rows = [...allFigures(index, reactions).values()];
	return {
		err: median(reactions.map((row) => row.err)),
		err24: median(reactions.map((row) => row.err24)),
		er: median(reactions.map((row) => row.er)),
		original: median(rows.map((row) => row.original)),
		corroborated: median(rows.map((row) => row.corroborated)),
		sourced: median(rows.map((row) => row.sourced))
	};
}
