import { describe, expect, test } from 'bun:test';
import {
	barHeight,
	bucketTicks,
	fillBuckets,
	historyRange,
	historyRangeFrom,
	historyTotal,
	mediaSegments,
	monthLabel,
	weekStart,
	yearTicks
} from '#lib/newsmix/history.js';

const months = [
	{ month: 1704067200, posts: 8 },
	{ month: 1706745600, posts: 26 }
];

describe('history strip', () => {
	test('scales bars to the busiest month with a visible floor', () => {
		expect(barHeight(26, 26)).toBe(72);
		expect(barHeight(8, 26)).toBe(22);
		expect(barHeight(1, 1000)).toBe(4);
		expect(barHeight(0, 26)).toBe(4);
		expect(barHeight(Number.NaN, 26)).toBe(4);
		// A broken max never divides by zero.
		expect(barHeight(5, 0)).toBeGreaterThanOrEqual(4);
	});

	test('adds the months up and names the covered range', () => {
		expect(historyTotal(months)).toBe(34);
		expect(historyTotal([])).toBe(0);
		expect(historyRange(months)).toEqual({ first: 1704067200, last: 1706745600 });
		expect(historyRange([])).toBeNull();
	});

	test('labels a month in the reader’s locale', () => {
		expect(monthLabel(1704067200, 'en')).toBe('Jan 2024');
		expect(monthLabel(1704067200, 'de')).toContain('2024');
	});

	test('puts one year tick at the first month of each year', () => {
		const span = [
			{ month: 1730419200, posts: 1 }, // Nov 2024
			{ month: 1733011200, posts: 2 }, // Dec 2024
			{ month: 1735689600, posts: 3 }, // Jan 2025
			{ month: 1738368000, posts: 4 }, // Feb 2025
			{ month: 1767225600, posts: 5 } // Jan 2026
		];
		expect(yearTicks(span)).toEqual([
			{ year: 2024, index: 0 },
			{ year: 2025, index: 2 },
			{ year: 2026, index: 4 }
		]);
		expect(yearTicks([])).toEqual([]);
	});

	test('splits a month into media shares', () => {
		expect(mediaSegments({ month: 0, posts: 10, media: { text: 5, image: 3, video: 2 } })).toEqual([
			{ key: 'text', share: 0.5 },
			{ key: 'image', share: 0.3 },
			{ key: 'video', share: 0.2 }
		]);
		// Nothing to draw without a split, or when every kind is zero.
		expect(mediaSegments({ month: 0, posts: 10 })).toEqual([]);
		expect(mediaSegments({ month: 0, posts: 0, media: { text: 0, image: 0, video: 0 } })).toEqual(
			[]
		);
		expect(
			mediaSegments({ month: 0, posts: 10, media: { text: 5, image: 2, video: 1, gif: 2 } }).map(
				(segment) => segment.key
			)
		).toEqual(['text', 'image', 'video', 'gif']);
		// Only the kinds that occur.
		expect(mediaSegments({ month: 0, posts: 4, media: { text: 4, image: 0, video: 0 } })).toEqual([
			{ key: 'text', share: 1 }
		]);
	});
});

describe('history windows', () => {
	// 2026-12-14 15:30 UTC, a Monday.
	const now = Date.UTC(2026, 11, 14, 15, 30) / 1000;

	test('reads a window from the URL, all time otherwise', () => {
		expect(historyRangeFrom('24h')).toBe('24h');
		expect(historyRangeFrom('1y')).toBe('1y');
		expect(historyRangeFrom('90d')).toBe('all');
		expect(historyRangeFrom(null)).toBe('all');
	});

	test('finds the Monday of a week like date_trunc', () => {
		expect(weekStart(now)).toBe(Date.UTC(2026, 11, 14) / 1000);
		expect(weekStart(Date.UTC(2026, 11, 13, 23) / 1000)).toBe(Date.UTC(2026, 11, 7) / 1000);
	});

	test('fills every hour of the last day, keeping counted hours', () => {
		const hour = Date.UTC(2026, 11, 14, 10) / 1000;
		const rows = fillBuckets([{ month: hour, posts: 5, media: null }], '24h', now);
		expect(rows).toHaveLength(25);
		expect(rows[0].month).toBe(Date.UTC(2026, 11, 13, 15) / 1000);
		expect(rows.at(-1)!.month).toBe(Date.UTC(2026, 11, 14, 15) / 1000);
		expect(rows.find((row) => row.month === hour)?.posts).toBe(5);
		expect(rows.reduce((sum, row) => sum + row.posts, 0)).toBe(5);
	});

	test('fills days and weeks, and leaves months alone', () => {
		expect(fillBuckets([], '7d', now)).toHaveLength(8);
		expect(fillBuckets([], '30d', now)).toHaveLength(31);
		const weeks = fillBuckets([], '1y', now);
		expect(weeks.length).toBeGreaterThanOrEqual(52);
		expect(weeks.every((row) => row.month === weekStart(row.month))).toBe(true);
		expect(fillBuckets(months, 'all', now)).toBe(months);
	});

	test('keeps rows off the grid instead of dropping them', () => {
		const odd = Date.UTC(2026, 11, 14, 10, 30) / 1000;
		const rows = fillBuckets([{ month: odd, posts: 2, media: null }], '24h', now);
		expect(rows.some((row) => row.month === odd && row.posts === 2)).toBe(true);
	});

	test('ticks where the next larger unit begins', () => {
		const hours = fillBuckets([], '24h', now);
		const ticks = bucketTicks(hours, 'hour', 'en');
		expect(ticks.map((tick) => tick.index)).toEqual([0, 9]);
		expect(bucketTicks(months, 'month', 'en').map((tick) => tick.label)).toEqual(['2024']);
	});
});
