/** What the catalogue already knows about a suggested channel, for whoever decides about it. */
import type { Known } from '#lib/newsmix/review/cases.js';
import { findChannel, type ChannelIndex } from './channels.js';

/** Enough names to judge by; the rest is a number. */
const MOST = 4;

/** Looks the channel up by id, or by handle when the suggestion came without one. Pure. */
export function knownChannel(
	index: Pick<ChannelIndex, 'byId' | 'entries' | 'graph'>,
	suggested: { channelId: number | null; username: string | null }
): Known {
	const handle = suggested.username?.trim().replace(/^@/, '').toLowerCase() || null;
	const entry =
		(suggested.channelId ? index.byId.get(suggested.channelId) : undefined) ??
		(handle ? findChannel(index as ChannelIndex, handle) : null) ??
		null;
	const id =
		suggested.channelId ??
		entry?.summary.channelId ??
		(handle
			? index.graph.channels.find((row) => row.username?.replace(/^@/, '').toLowerCase() === handle)
					?.channelId
			: null) ??
		null;

	const times = new Map<number, number>();
	if (id !== null) {
		for (const edge of index.graph.edges) {
			if (edge.cited_id !== Number(id) || edge.citing_id === Number(id)) continue;
			times.set(edge.citing_id, (times.get(edge.citing_id) ?? 0) + edge.weight);
		}
	}
	return {
		listed: entry ? { channelId: entry.summary.channelId, name: entry.summary.name } : null,
		citedBy: times.size,
		citations: [...times.values()].reduce((sum, value) => sum + value, 0),
		most: [...times]
			.sort((a, b) => b[1] - a[1])
			.flatMap(([channelId, count]) => {
				const name = index.byId.get(channelId)?.summary.name;
				return name ? [{ channelId, name, times: count }] : [];
			})
			.slice(0, MOST)
	};
}
