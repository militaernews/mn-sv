/** Sort orders for a language's channel list, shared by the server load and the client. */
export const CHANNEL_SORTS = ['subscribers', 'cited', 'posts', 'name'] as const;

export type ChannelSort = (typeof CHANNEL_SORTS)[number];

export interface SortableChannel {
	name: string;
	cited: number;
	posts: number;
	subscribers: number | null;
}

export function isChannelSort(value: string): value is ChannelSort {
	return (CHANNEL_SORTS as readonly string[]).includes(value);
}

/**
 * The figure a channel list sorted by `sort` should show on each entry, or
 * null for name sorting (where the handle stays useful).
 */
export function sortedFigure(
	sort: ChannelSort,
	channel: SortableChannel
): { key: Exclude<ChannelSort, 'name'>; value: number | null } | null {
	if (sort === 'name') return null;
	if (sort === 'subscribers') return { key: sort, value: channel.subscribers };
	if (sort === 'cited') return { key: sort, value: channel.cited };
	return { key: sort, value: channel.posts };
}

/**
 * Orders channels for one sort, best first. Missing figures sink, ties go to
 * the more cited channel and then to the name, so the order is stable.
 */
export function sortChannels<T extends SortableChannel>(
	rows: readonly T[],
	sort: ChannelSort
): T[] {
	const pick = (row: T) =>
		sort === 'subscribers'
			? row.subscribers
			: sort === 'cited'
				? row.cited
				: sort === 'posts'
					? row.posts
					: null;
	return [...rows].sort((a, b) => {
		if (sort === 'name') {
			return a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }) || b.cited - a.cited;
		}
		return (
			(pick(b) ?? -1) - (pick(a) ?? -1) ||
			b.cited - a.cited ||
			a.name.localeCompare(b.name, 'de', { sensitivity: 'base' })
		);
	});
}
