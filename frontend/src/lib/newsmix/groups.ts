/** Figures for a group of channels: everything in one language, or the favourites. Pure. */
import { regionCodeList, regionCodes } from './regions.js';
import type { ChannelSummary, Facet } from './types.js';

/** How often each value occurs, most common first. */
export function tally(values: readonly (string | null | undefined)[]): Facet[] {
	const counts = new Map<string, number>();
	for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts.entries()]
		.map(([value, count]) => ({ value, count }))
		.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

type Measured = Pick<ChannelSummary, 'subscribers' | 'perDay' | 'quietSince'>;

export interface GroupFigures {
	/** Subscriptions added up. One person can follow several channels, so these are not people. */
	subscriptions: number;
	/** Posts a day, all channels together. */
	perDay: number;
	/** Channels that have been silent for two weeks. */
	quiet: number;
}

export function groupFigures(channels: readonly Measured[]): GroupFigures {
	const sum = (figure: (channel: Measured) => number | null) =>
		channels.reduce((total, channel) => total + (figure(channel) ?? 0), 0);
	return {
		subscriptions: sum((channel) => channel.subscribers),
		// A silent channel has an average from better days.
		perDay: sum((channel) => (channel.quietSince ? 0 : channel.perDay)),
		quiet: channels.filter((channel) => channel.quietSince).length
	};
}

/** The part of a group from one country and of one kind; an empty choice takes everything. */
export function inGroup(
	channel: Pick<ChannelSummary, 'regions' | 'category'>,
	region: string,
	kind: string
): boolean {
	const countries = regionCodeList(channel.regions);
	const wanted = regionCodes(region);
	return (
		(!region || wanted.some((code) => countries.includes(code))) &&
		(!kind || channel.category === kind)
	);
}

/**
 * The channels a group cites most that do not belong to it: `by` says how many of the group
 * cite the channel. Ties go to the one cited more often.
 */
export function alsoCited(
	edges: readonly { citing_id: number; cited_id: number; weight: number }[],
	group: ReadonlySet<number>,
	limit: number
): { channelId: number; by: number }[] {
	const found = new Map<number, { by: Set<number>; weight: number }>();
	for (const edge of edges) {
		const from = Number(edge.citing_id);
		const to = Number(edge.cited_id);
		if (!group.has(from) || group.has(to)) continue;
		const entry = found.get(to) ?? { by: new Set<number>(), weight: 0 };
		entry.by.add(from);
		entry.weight += Number(edge.weight);
		found.set(to, entry);
	}
	return [...found.entries()]
		.sort(([, a], [, b]) => b.by.size - a.by.size || b.weight - a.weight)
		.slice(0, limit)
		.map(([channelId, { by }]) => ({ channelId, by: by.size }));
}
