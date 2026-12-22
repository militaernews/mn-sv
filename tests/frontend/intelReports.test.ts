/** The list of reports and the pace of the last weeks on the Intel page. */
import { describe, expect, test } from 'bun:test';
import { paceOf, reportsOf, wholeDays } from '#lib/intel/reports.js';

const row = (region: string, ...headlines: [at: number, text: string][]) => ({
	region,
	sources: 1,
	posts: 1,
	active: 1,
	weeks: [],
	headlines: headlines.map(([at, text]) => ({ at, text, channel: 'Front Report' }))
});

test('reports are sorted by time and listed once', () => {
	const list = reportsOf([row('UA', [30, 'b'], [10, 'a']), row('RU', [30, 'b'], [20, 'c'])]);
	expect(list.map(({ region, text }) => `${region} ${text}`)).toEqual(['UA b', 'RU c', 'UA a']);
});

describe('pace', () => {
	const DAY = 86_400;
	const day = (index: number, posts: number) => ({ day: index * DAY, posts, forwards: 0 });

	test('days without posts are filled in', () => {
		expect(wholeDays([day(1, 5), day(4, 7)]).map(({ posts }) => posts)).toEqual([5, 0, 0, 7]);
		expect(wholeDays([])).toEqual([]);
	});

	test('compares two whole weeks and leaves today out', () => {
		const days = [
			...Array.from({ length: 7 }, (_, i) => day(i, 10)),
			...Array.from({ length: 7 }, (_, i) => day(7 + i, i === 3 ? 25 : 10)),
			day(14, 1)
		];
		const pace = paceOf(days, 14 * DAY)!;
		expect(pace.week).toBe(85);
		expect(pace.change).toBeCloseTo(85 / 70 - 1, 6);
		expect(pace.peak.day).toBe(10 * DAY);
		expect(pace.mean).toBeCloseTo(155 / 14, 6);
	});

	test('says nothing about a change without a week to compare with', () => {
		expect(paceOf([day(0, 10), day(1, 20)], 2 * DAY)?.change).toBeNull();
		expect(paceOf([day(2, 10)], 2 * DAY)).toBeNull();
	});
});
