import { describe, expect, test } from 'bun:test';
import { TREND_COLOUR, chartDate, spansYears, trend } from '#lib/trend.js';

const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 1000;

describe('chart trend', () => {
	test('compares the first and the last value shown, skipping gaps', () => {
		expect(trend([2, 9, 1, 3])).toBe('up');
		expect(trend([null, 5, 9, 4, null])).toBe('down');
		expect(trend([4, 1, 4])).toBe('flat');
		expect(trend([7])).toBe('flat');
		expect(trend([])).toBe('flat');
	});

	test('growth is green and decline red', () => {
		expect(TREND_COLOUR.up).toContain('success');
		expect(TREND_COLOUR.down).toContain('error');
	});
});

describe('chart dates', () => {
	test('day and upper-case month, with the year only when asked', () => {
		expect(chartDate(at('2026-12-21'), 'en')).toBe('21 DEC');
		expect(chartDate(at('2027-01-14'), 'en', { year: true })).toBe('14 JAN 2027');
		expect(chartDate('2027-01-14', 'en', { year: true })).toBe('14 JAN 2027');
		expect(chartDate(at('2026-12-01'), 'en', { month: true })).toBe('DEC');
	});

	test('German months lose their abbreviation dot', () => {
		expect(chartDate(at('2026-12-21'), 'de')).toBe('21 DEZ');
		expect(chartDate(at('2027-01-14'), 'de', { year: true })).toBe('14 JAN 2027');
	});

	test('the year shows when the chart spans two years', () => {
		expect(spansYears([at('2026-12-01'), at('2026-12-31')])).toBe(false);
		expect(spansYears([at('2026-12-20'), at('2027-01-14')])).toBe(true);
		expect(spansYears(['2026-12-30', '2027-01-02'])).toBe(true);
	});
});
