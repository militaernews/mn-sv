/** Comparing published figures of countries on the Intel country pages. */
import { describe, expect, test } from 'bun:test';
import {
	COMPARABLE,
	figureLines,
	pillarLines,
	withOf,
	writeFigure,
	yearOf
} from '#lib/intel/figures.js';

describe('lines', () => {
	test('of the power index run from 0 to 100, the heaviest part first', () => {
		const lines = pillarLines(['DE', 'US']);
		expect(lines[0].id).toBe('outlays');
		for (const { marks, all } of lines) {
			for (const mark of all) {
				expect(mark.at).toBeGreaterThanOrEqual(0);
				expect(mark.at).toBeLessThanOrEqual(1);
			}
			if (marks[0]) expect(marks[0].at).toBeCloseTo(marks[0].value / 100, 6);
		}
	});

	test('know the place of the first country', () => {
		const spend = figureLines(['US', 'DE']).find(({ id }) => id === 'spend')!;
		expect(spend.place).toBe(1);
		expect(spend.marks[0]?.at).toBe(1);
		expect(spend.marks[1]!.at).toBeLessThan(0.5);
		expect(figureLines(['DE', 'US']).find(({ id }) => id === 'spend')!.place).toBeGreaterThan(1);
	});

	test('leave out figures none of the countries has', () => {
		// No country has a value for these two, see facts.ts.
		const ids = figureLines(['DE']).map(({ id }) => id);
		expect(ids).not.toContain('militaryBurden');
		expect(ids).not.toContain('armedForces');
		expect(figureLines(['TV'])).toEqual([]);
		expect(pillarLines(['TV'])).toEqual([]);
	});

	test('keep a gap for a country without the figure', () => {
		const lines = figureLines(['DE', 'XX']);
		expect(lines[0].marks[1]).toBeNull();
	});
});

test('figures are written in their unit, World Bank ones with a year', () => {
	expect(writeFigure('spend', 114e9, 'en')).toBe('$114B');
	expect(writeFigure('lifeExpectancy', 81.3, 'en')).toBe('81.3');
	expect(yearOf('population', 'DE')).toMatch(/^20\d\d$/);
	expect(yearOf('spend', 'DE')).toBeNull();
});

test('codes from an address are checked', () => {
	expect(withOf('ru,pl,xx,ru,ua', 'UA')).toEqual(['RU', 'PL']);
	expect(withOf('US,CN,RU,IN,FR', 'DE')).toHaveLength(3);
	expect(withOf(null, 'DE')).toEqual([]);
	expect(COMPARABLE.length).toBeGreaterThan(40);
});
