/** Figures for the Intel map: values, shades and how they are written. */
import { describe, expect, test } from 'bun:test';
import { span } from '#lib/convert/time.js';
import {
	MEASURES,
	change,
	classOf,
	classes,
	placeOf,
	ranked,
	shade,
	valuesOf,
	write,
	type RegionRow
} from '#lib/intel/measures.js';

const row = (region: string, more: Partial<RegionRow> = {}): RegionRow => ({
	region,
	sources: 1,
	posts: 100,
	active: 1,
	weeks: [30, 30, 30, 30],
	headlines: [],
	...more
});

describe('change', () => {
	test('compares the last week with the average before', () => {
		expect(change([20, 30, 40, 45])).toBeCloseTo(0.5, 6);
		expect(change([40, 40, 40, 10])).toBeCloseTo(-0.75, 6);
	});
	test('says nothing about quiet countries or missing weeks', () => {
		expect(change([3, 2, 4, 30])).toBeNull();
		expect(change([])).toBeNull();
		expect(change([50])).toBeNull();
	});
});

describe('valuesOf', () => {
	const regions = [
		row('UA', { sources: 40, posts: 900, weeks: [200, 200, 200, 300] }),
		row('DE', { sources: 3, posts: 0, weeks: [0, 0, 0, 0] }),
		row('FR', { sources: 0 })
	];
	test('leaves out countries without a value', () => {
		expect([...valuesOf('sources', regions)]).toEqual([
			['UA', 40],
			['DE', 3]
		]);
		expect([...valuesOf('posts', regions).keys()]).toEqual(['UA', 'FR']);
		expect(valuesOf('change', regions).get('UA')).toBeCloseTo(0.5, 6);
		expect(valuesOf('change', regions).has('DE')).toBe(false);
	});
	test('published figures need no collected data', () => {
		expect(valuesOf('spend', []).get('US')).toBe(954e9);
		// 114 of 5,050 billion dollars.
		expect(valuesOf('burden', []).get('DE')).toBeCloseTo(0.0226, 4);
		expect(valuesOf('exports', []).get('US')).toBeCloseTo(0.42, 6);
		expect(valuesOf('power', []).get('US')).toBeGreaterThan(valuesOf('power', []).get('DE')!);
		for (const id of MEASURES)
			for (const value of valuesOf(id, regions).values()) expect(Number.isFinite(value)).toBe(true);
	});
});

describe('ranking', () => {
	const values = new Map([
		['PL', 5],
		['DE', 9],
		['AT', 5],
		['CH', 1]
	]);
	test('sorts by value, then by name', () => {
		expect(ranked(values, (code) => code).map(([code]) => code)).toEqual(['DE', 'AT', 'PL', 'CH']);
	});
	test('equal values share a place', () => {
		expect(placeOf(values, 'DE')).toBe(1);
		expect(placeOf(values, 'PL')).toBe(2);
		expect(placeOf(values, 'AT')).toBe(2);
		expect(placeOf(values, 'CH')).toBe(4);
		expect(placeOf(values, 'XX')).toBeNull();
	});
});

describe('classes', () => {
	test('spread the countries evenly although a few are far ahead', () => {
		const values = [1, 1, 2, 2, 3, 4, 6, 9, 41, 512];
		const ends = classes('sources', values);
		expect(ends[0]).toBe(1);
		expect(ends.length).toBeGreaterThanOrEqual(4);
		expect(ends).toEqual(ends.toSorted((a, b) => a - b));
		expect(classOf(1, ends)).toBe(0);
		expect(classOf(512, ends)).toBe(ends.length - 1);
	});
	test('have round ends and no empty ones', () => {
		expect(classes('spend', [118.7, 233, 351, 467, 1234])).toEqual([118.7, 230, 350, 470, 1200]);
		expect(classes('sources', [2, 2, 2])).toEqual([2]);
		expect(classes('sources', [])).toEqual([]);
	});
	test('a change has fixed ends around "as usual"', () => {
		const ends = classes('change', [0.1, 3]);
		expect(classOf(-0.9, ends)).toBe(0);
		expect(classOf(0, ends)).toBe(2);
		expect(classOf(0.8, ends)).toBe(4);
	});
});

describe('shades', () => {
	test('get stronger with the value and use the full accent for the last class', () => {
		const strength = (index: number, count: number) =>
			Number(shade(index, count, 'posts').match(/(\d+)%/)?.[1]);
		expect([0, 1, 2, 3, 4].map((index) => strength(index, 5))).toEqual([26, 45, 63, 82, 100]);
		expect([strength(0, 2), strength(1, 2)]).toEqual([26, 100]);
	});
	test('of a change meet in grey', () => {
		expect(shade(2, 5, 'change')).toContain('--muted');
		expect(shade(4, 5, 'change')).toContain('--accent');
		expect(shade(0, 5, 'change')).not.toContain('--accent');
	});
});

describe('writing', () => {
	test('uses the units of the measure', () => {
		expect(write('change', 0.254, 'en')).toBe('+25%');
		expect(write('change', 0, 'en')).toBe('0%');
		expect(write('spend', 954e9, 'en')).toBe('$954B');
		expect(write('burden', 0.0226, 'de')).toBe('2,3\u00a0%');
		expect(write('power', 41, 'en')).toBe('41.0');
	});
	test('writes a delay', () => {
		expect(span(45 * 60, 'en')).toBe('45 min');
		expect(span(3 * 3600, 'en')).toBe('3 hr');
		expect(span(50 * 3600, 'en')).toBe('2 days');
	});
});
