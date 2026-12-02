import { describe, expect, test } from 'bun:test';
import {
	bucketStart,
	change,
	figures,
	group,
	linePaths,
	niceMax,
	type EngagementDay
} from '#lib/newsmix/engagement.js';

const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 1000;

function day(iso: string, values: Partial<EngagementDay> = {}): EngagementDay {
	return {
		day: at(iso),
		posts: 1,
		viewed: 1,
		views: 100,
		interactions: 2,
		sampled24: 0,
		views24: 0,
		subscribers: 1000,
		...values
	};
}

describe('newsmix engagement figures', () => {
	test('ERR weights each day by its own audience, ER by views', () => {
		const result = figures([
			day('2026-11-02', { posts: 2, viewed: 2, views: 500, interactions: 10 }),
			day('2026-11-03', { views: 600, interactions: 5, subscribers: 2000 })
		]);
		expect(result.posts).toBe(3);
		expect(result.err).toBeCloseTo(80 / 3);
		expect(result.er).toBeCloseTo((15 / 1100) * 100);
		expect(result.err24).toBeNull();
	});

	test('missing audiences and empty days give null, never NaN', () => {
		expect(figures([])).toEqual({ posts: 0, err: null, err24: null, er: null });
		const result = figures([day('2026-11-02', { subscribers: null, views: 0, viewed: 0 })]);
		expect(result.err).toBeNull();
		expect(result.er).toBeNull();
	});

	test('ERR24 only counts posts with a 24-hour reading', () => {
		const result = figures([day('2026-12-01', { posts: 4, sampled24: 2, views24: 100 })]);
		expect(result.err24).toBeCloseTo(5);
	});
});

describe('newsmix engagement grouping', () => {
	test('weeks start on Monday and months on the first, in UTC', () => {
		// 2026-11-04 is a Wednesday.
		expect(bucketStart(at('2026-11-04') + 3600, 'day')).toBe(at('2026-11-04'));
		expect(bucketStart(at('2026-11-04'), 'week')).toBe(at('2026-11-02'));
		expect(bucketStart(at('2026-11-08'), 'week')).toBe(at('2026-11-02'));
		expect(bucketStart(at('2026-11-09'), 'week')).toBe(at('2026-11-09'));
		expect(bucketStart(at('2026-11-30'), 'month')).toBe(at('2026-11-01'));
	});

	test('groups days and keeps empty buckets in between', () => {
		const days = [day('2026-11-02'), day('2026-11-03'), day('2026-11-05')];
		const daily = group(days, 'day');
		expect(daily.map((point) => point.start)).toEqual([
			at('2026-11-02'),
			at('2026-11-03'),
			at('2026-11-04'),
			at('2026-11-05')
		]);
		expect(daily[2]).toMatchObject({ posts: 0, days: 0, err: null });
		const weekly = group(days, 'week');
		expect(weekly).toHaveLength(1);
		expect(weekly[0]).toMatchObject({ start: at('2026-11-02'), posts: 3, days: 3 });
		expect(weekly[0].err).toBeCloseTo(10);
		const monthly = group([day('2026-10-31'), day('2026-12-01')], 'month');
		expect(monthly.map((point) => point.start)).toEqual([
			at('2026-10-01'),
			at('2026-11-01'),
			at('2026-12-01')
		]);
		expect(group([], 'week')).toEqual([]);
	});

	test('change is relative and null without a base', () => {
		expect(change(12, 10)).toBeCloseTo(20);
		expect(change(8, 10)).toBeCloseTo(-20);
		expect(change(5, 0)).toBeNull();
		expect(change(null, 10)).toBeNull();
		expect(change(5, null)).toBeNull();
	});
});

describe('newsmix engagement chart', () => {
	test('splits the line at gaps and centres a single point', () => {
		expect(linePaths([10, 20, null, 5, 10], 20, 400, 100)).toEqual([
			'0.00,50.00 100.00,0.00',
			'300.00,75.00 400.00,50.00'
		]);
		expect(linePaths([4], 8, 100, 10)).toEqual(['50.00,5.00']);
		expect(linePaths([null, null], 1, 100, 10)).toEqual([]);
	});

	test('rounds the axis up to a readable value', () => {
		expect(niceMax(0)).toBe(1);
		expect(niceMax(Number.NaN)).toBe(1);
		expect(niceMax(37)).toBe(50);
		expect(niceMax(2.1)).toBe(2.5);
		expect(niceMax(0.8)).toBe(1);
	});
});
