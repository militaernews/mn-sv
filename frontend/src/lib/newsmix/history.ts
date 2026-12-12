/** The monthly history strip: bar heights and the range it covers. */
import type { HistoryMonth } from './types.js';

/** Bar height in px for one month, relative to the busiest, at least `floor`. */
export function barHeight(posts: number, max: number, pixels = 72, floor = 4): number {
	if (!Number.isFinite(posts) || posts <= 0) return floor;
	return Math.max(floor, Math.round((posts / Math.max(1, max)) * pixels));
}

/** Total posts across the months. */
export function historyTotal(months: HistoryMonth[]): number {
	return months.reduce((sum, row) => sum + row.posts, 0);
}

/** First and last month in a strip, or null when empty. */
export function historyRange(months: HistoryMonth[]): { first: number; last: number } | null {
	return months.length ? { first: months[0].month, last: months[months.length - 1].month } : null;
}

/** Month label in the given locale, e.g. "Jan 2024". Months are UTC timestamps. */
export function monthLabel(month: number, locale: string): string {
	return new Date(month * 1000).toLocaleDateString(locale, {
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC'
	});
}

/** One tick per calendar year in the strip, at the first month of that year. */
export function yearTicks(months: HistoryMonth[]): { year: number; index: number }[] {
	const ticks: { year: number; index: number }[] = [];
	months.forEach((row, index) => {
		const year = new Date(row.month * 1000).getUTCFullYear();
		if (ticks.at(-1)?.year !== year) ticks.push({ year, index });
	});
	return ticks;
}

export type MediaKind = 'text' | 'image' | 'video' | 'gif';

/** CSS variable carrying each media kind's colour, shared by bar, popup and legend. */
export const MEDIA_COLOUR: Record<MediaKind, string> = {
	text: 'var(--nm-c1)',
	image: 'var(--nm-c3)',
	video: 'var(--nm-c2)',
	gif: 'var(--nm-c5)'
};

/** A month's media split as shares of its bar (each 0..1, summing to 1), or none when unknown. */
export function mediaSegments(row: HistoryMonth): { key: MediaKind; share: number }[] {
	const media = row.media;
	if (!media) return [];
	const total = (media.text ?? 0) + (media.image ?? 0) + (media.video ?? 0) + (media.gif ?? 0);
	if (total <= 0) return [];
	return (['text', 'image', 'video', 'gif'] as const)
		.map((key) => ({ key, share: (media[key] ?? 0) / total }))
		.filter((segment) => segment.share > 0);
}
