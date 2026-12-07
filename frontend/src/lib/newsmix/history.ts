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

/** Month label in the given locale, e.g. "Jan 2024". */
export function monthLabel(month: number, locale: string): string {
	return new Date(month * 1000).toLocaleDateString(locale, { month: 'short', year: 'numeric' });
}
