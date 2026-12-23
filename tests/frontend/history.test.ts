import { describe, expect, test } from 'bun:test';
import {
	bucketEnd,
	bucketTicks,
	fillBuckets,
	historyRangeFrom,
	monthLabel,
	weekStart
} from '#lib/newsmix/history.js';

const months = [
	{ month: 1704067200, posts: 8 },
	{ month: 1706745600, posts: 26 }
];

describe('history strip', () => {
	test('labels a month in the reader’s locale', () => {
		expect(monthLabel(1704067200, 'en')).toBe('Jan 2024');
		expect(monthLabel(1704067200, 'de')).toContain('2024');
	});

	test('knows where a bucket ends, whatever the length of the month', () => {
		const at = (iso: string) => Date.parse(iso) / 1000;
		expect(bucketEnd(at('2024-02-01T00:00:00Z'), 'month')).toBe(at('2024-03-01T00:00:00Z'));
		expect(bucketEnd(at('2026-12-01T00:00:00Z'), 'month')).toBe(at('2027-01-01T00:00:00Z'));
		expect(bucketEnd(at('2026-12-21T00:00:00Z'), 'week')).toBe(at('2026-12-28T00:00:00Z'));
		expect(bucketEnd(at('2026-12-23T00:00:00Z'), 'day')).toBe(at('2026-12-24T00:00:00Z'));
		expect(bucketEnd(at('2026-12-23T23:00:00Z'), 'hour')).toBe(at('2026-12-24T00:00:00Z'));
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
