/** Sort orders of the channel lists, shared by the server and the browser. */
export const CHANNEL_SORTS = ['cited', 'subscribers', 'active', 'posts', 'name'] as const;

export type ChannelSort = (typeof CHANNEL_SORTS)[number];

export interface SortableChannel {
	name: string;
	cited: number;
	posts: number;
	subscribers: number | null;
	/** Posts per day; missing until the channel was measured. */
	perDay?: number | null;
}

export function isChannelSort(value: string): value is ChannelSort {
	return (CHANNEL_SORTS as readonly string[]).includes(value);
}

/** The figure behind each order; names have none. */
const FIGURES: Record<Exclude<ChannelSort, 'name'>, (row: SortableChannel) => number | null> = {
	cited: (row) => row.cited,
	subscribers: (row) => row.subscribers,
	active: (row) => row.perDay ?? null,
	posts: (row) => row.posts
};

/**
 * The figure a list sorted by `sort` shows on each entry, or null for name sorting (where the
 * handle stays useful).
 */
export function sortedFigure(
	sort: ChannelSort,
	channel: SortableChannel
): { key: Exclude<ChannelSort, 'name'>; value: number | null } | null {
	return sort === 'name' ? null : { key: sort, value: FIGURES[sort](channel) };
}

const byName = (a: SortableChannel, b: SortableChannel) =>
	a.name.localeCompare(b.name, 'de', { sensitivity: 'base' });

/**
 * Compares two channels for one order, best first. Missing figures sink, ties go to the more
 * cited channel and then to the name, so the order is stable.
 */
export function channelOrder(sort: ChannelSort) {
	return (a: SortableChannel, b: SortableChannel): number => {
		if (sort === 'name') return byName(a, b) || b.cited - a.cited;
		const figure = FIGURES[sort];
		return (figure(b) ?? -1) - (figure(a) ?? -1) || b.cited - a.cited || byName(a, b);
	};
}

export function sortChannels<T extends SortableChannel>(
	rows: readonly T[],
	sort: ChannelSort
): T[] {
	return rows.toSorted(channelOrder(sort));
}
