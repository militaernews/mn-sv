/** Collected posts over time: the windows to choose from and the buckets they count in. */
import type { HistoryMonth } from './types.js';

/** Month label in the given locale, e.g. "Jan 2024". Months are UTC timestamps. */
export function monthLabel(month: number, locale: string): string {
	return new Date(month * 1000).toLocaleDateString(locale, {
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC'
	});
}

export const MEDIA_KINDS = ['text', 'image', 'video', 'gif'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/** CSS variable carrying each media kind's colour, shared by bar, popup and legend. */
export const MEDIA_COLOUR: Record<MediaKind, string> = {
	text: 'var(--nm-c1)',
	image: 'var(--nm-c3)',
	video: 'var(--nm-c2)',
	gif: 'var(--nm-c5)'
};

const HOUR = 3_600;
const DAY = 86_400;

/** Windows the collected-history chart offers, and the bucket each one counts in. */
export const HISTORY_RANGES = ['24h', '7d', '30d', '1y', 'all'] as const;
export type HistoryRange = (typeof HISTORY_RANGES)[number];
export type HistoryBucket = 'hour' | 'day' | 'week' | 'month';
export const HISTORY_BUCKET: Record<HistoryRange, HistoryBucket> = {
	'24h': 'hour',
	'7d': 'day',
	'30d': 'day',
	'1y': 'week',
	all: 'month'
};

/** A history range from a URL value, all time otherwise. */
export function historyRangeFrom(value: string | null): HistoryRange {
	return HISTORY_RANGES.includes(value as HistoryRange) ? (value as HistoryRange) : 'all';
}

/** Where the bucket beginning at `start` ends, in unix seconds. Months differ in length. */
export function bucketEnd(start: number, bucket: HistoryBucket): number {
	if (bucket === 'month') {
		const date = new Date(start * 1000);
		return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / 1000;
	}
	return start + { hour: HOUR, day: DAY, week: 7 * DAY }[bucket];
}

/** Label of one bucket's start: hour, day, week (its Monday) or month, in UTC. */
export function bucketLabel(start: number, bucket: HistoryBucket, locale: string): string {
	const date = new Date(start * 1000);
	if (bucket === 'month') return monthLabel(start, locale);
	// Server and browser agree on UTC, so the label is marked as such.
	if (bucket === 'hour')
		return `${date.toLocaleString(locale, {
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'UTC'
		})} UTC`;
	return date.toLocaleDateString(locale, {
		day: 'numeric',
		month: 'short',
		year: bucket === 'week' ? 'numeric' : undefined,
		timeZone: 'UTC'
	});
}

const WINDOW_DAYS: Partial<Record<HistoryRange, number>> = { '7d': 7, '30d': 30, '1y': 365 };

/** Start of the UTC week (Monday) holding `seconds`, like Postgres' date_trunc('week'). */
export function weekStart(seconds: number): number {
	const day = Math.floor(seconds / DAY);
	// 1970-01-01 was a Thursday: three days after a Monday.
	return (day - ((day + 3) % 7)) * DAY;
}

/**
 * Every bucket of the window, with empty ones filled in so quiet stretches stay
 * visible. Months are left as they come: all time has no fixed start.
 */
export function fillBuckets(
	rows: HistoryMonth[],
	range: HistoryRange,
	now: number
): HistoryMonth[] {
	const bucket = HISTORY_BUCKET[range];
	if (bucket === 'month') return rows;
	let start: number;
	let end: number;
	let step: number;
	if (bucket === 'hour') {
		step = HOUR;
		end = Math.floor(now / HOUR) * HOUR;
		start = Math.floor((now - DAY) / HOUR) * HOUR;
	} else if (bucket === 'day') {
		step = DAY;
		end = Math.floor(now / DAY) * DAY;
		start = Math.floor((now - (WINDOW_DAYS[range] ?? 30) * DAY) / DAY) * DAY;
	} else {
		step = 7 * DAY;
		end = weekStart(now);
		start = weekStart(now - (WINDOW_DAYS[range] ?? 365) * DAY);
	}
	const byStart = new Map(rows.map((row) => [row.month, row]));
	const filled: HistoryMonth[] = [];
	for (let at = start; at <= end; at += step) {
		filled.push(byStart.get(at) ?? { month: at, posts: 0, media: null });
		byStart.delete(at);
	}
	// Rows off the grid (another time zone on the server) are kept, unless they predate the window.
	const offGrid = [...byStart.values()].filter((row) => row.month >= start);
	return [...filled, ...offGrid].sort((a, b) => a.month - b.month);
}

/** Axis ticks where the next larger unit begins: years for months and weeks, months for days, days for hours. */
export function bucketTicks(
	rows: HistoryMonth[],
	bucket: HistoryBucket,
	locale: string
): { key: string; label: string; index: number }[] {
	const ticks: { key: string; label: string; index: number }[] = [];
	rows.forEach((row, index) => {
		const date = new Date(row.month * 1000);
		let key: string;
		let label: string;
		if (bucket === 'month' || bucket === 'week') {
			key = label = String(date.getUTCFullYear());
		} else if (bucket === 'day') {
			key = `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
			label = date.toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' });
		} else {
			key = date.toISOString().slice(0, 10);
			label = date.toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
		}
		if (ticks.at(-1)?.key !== key) ticks.push({ key, label, index });
	});
	return ticks;
}
