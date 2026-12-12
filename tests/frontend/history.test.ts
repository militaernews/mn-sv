import { describe, expect, test } from 'bun:test';
import {
	barHeight,
	historyRange,
	historyTotal,
	mediaSegments,
	monthLabel,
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
