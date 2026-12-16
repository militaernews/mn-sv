import { describe, expect, test } from 'bun:test';
import {
	POWER_DATA,
	POWER_WEIGHTS,
	pillarScores,
	powerIndex,
	powerSensitivity
} from '#lib/intel/power.js';

describe('MNPX power index', () => {
	test('weights add up to one', () => {
		const total = Object.values(POWER_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
		expect(total).toBeCloseTo(1, 10);
	});

	test('Germany scores 41.7 with the full pillar set', () => {
		const result = powerIndex('DE');
		expect(result).not.toBeNull();
		expect(result!.score).toBe(41.7);
		expect(Math.round(result!.pillars.outlays!)).toBe(34);
		expect(Math.round(result!.pillars.forces!)).toBe(9);
		// The economic and civic pillars are all scored for Germany.
		for (const key of ['fiscal', 'society', 'press'] as const) {
			expect(result!.pillars[key]).toBeNumber();
		}
	});

	test('fiscal health mixes debt and trade', () => {
		const clean = pillarScores({
			spend: 1,
			personnel: 1,
			exports: 0,
			tech: 0,
			gdp: 1,
			strategy: 0,
			debt: 0,
			trade: 10
		});
		expect(clean.fiscal).toBe(100);
		const strained = pillarScores({
			spend: 1,
			personnel: 1,
			exports: 0,
			tech: 0,
			gdp: 1,
			strategy: 0,
			debt: 150,
			trade: -10
		});
		expect(strained.fiscal).toBe(0);
		// Only one of the two known: it carries the pillar alone.
		const onlyDebt = pillarScores({
			spend: 1,
			personnel: 1,
			exports: 0,
			tech: 0,
			gdp: 1,
			strategy: 0,
			debt: 40
		});
		expect(onlyDebt.fiscal).toBe(60);
	});

	test('equality and press freedom score their own pillars', () => {
		const low = pillarScores({
			spend: 1,
			personnel: 1,
			exports: 0,
			tech: 0,
			gdp: 1,
			strategy: 0,
			gini: 20,
			press: 90
		});
		expect(low.society).toBe(60);
		expect(low.press).toBe(90);
		// A Gini of 50 or worse scores nothing.
		const unequal = pillarScores({
			spend: 1,
			personnel: 1,
			exports: 0,
			tech: 0,
			gdp: 1,
			strategy: 0,
			gini: 60
		});
		expect(unequal.society).toBe(0);
	});

	test('missing pillars redistribute their weight', () => {
		const bare = pillarScores({ spend: 1, personnel: 1, exports: 0, tech: 0, gdp: 1, strategy: 0 });
		expect(bare.fiscal).toBeUndefined();
		expect(bare.society).toBeUndefined();
		expect(bare.press).toBeUndefined();
		// Austria has no optional figures; it still gets a score from the six core pillars.
		expect(powerIndex('AT')!.score).toBeGreaterThan(0);
	});

	test('the ordering matches the published analysis', () => {
		const score = (code: string) => powerIndex(code)!.score;
		expect(score('US')).toBeGreaterThan(score('CN'));
		expect(score('CN')).toBeGreaterThan(score('RU'));
		expect(score('RU')).toBeGreaterThan(score('FR'));
		expect(score('FR')).toBeGreaterThan(score('PL'));
	});

	test('countries without recorded figures have no index', () => {
		expect(powerIndex('XY')).toBeNull();
		expect(powerIndex('')).toBeNull();
	});

	test('region codes are case-insensitive', () => {
		expect(powerIndex('de')!.score).toBe(powerIndex('DE')!.score);
	});

	test('every anchor saturates at 100 instead of overshooting', () => {
		const huge = pillarScores({
			spend: 5000,
			personnel: 9_000_000,
			exports: 90,
			tech: 180,
			gdp: 120,
			strategy: 140,
			debt: -50,
			trade: 30,
			gini: -5,
			press: 130
		});
		for (const value of Object.values(huge)) expect(value).toBeLessThanOrEqual(100);
		expect(huge.outlays).toBe(100);
		expect(huge.economy).toBe(100);
		expect(huge.tech).toBe(100);
		expect(huge.strategy).toBe(100);
		expect(huge.press).toBe(100);
		const broken = pillarScores({
			spend: Number.NaN,
			personnel: -1,
			exports: -5,
			tech: Number.POSITIVE_INFINITY,
			gdp: Number.NaN,
			strategy: -10
		});
		expect(broken.outlays).toBe(0);
		expect(broken.economy).toBe(0);
		expect(broken.exports).toBe(0);
		expect(broken.forces).toBe(0);
		expect(broken.strategy).toBe(0);
	});

	test('the weight sensitivity band brackets the score and is deterministic', () => {
		const score = powerIndex('DE')!.score;
		const band = powerSensitivity('DE')!;
		expect(band.low).toBeLessThanOrEqual(score);
		expect(band.high).toBeGreaterThanOrEqual(score);
		expect(band).toEqual(powerSensitivity('DE'));
		expect(powerSensitivity('XY')).toBeNull();
	});

	test('every recorded country scores between 0 and 100', () => {
		for (const code of Object.keys(POWER_DATA)) {
			const result = powerIndex(code)!;
			expect(result.score).toBeGreaterThanOrEqual(0);
			expect(result.score).toBeLessThanOrEqual(100);
			for (const value of Object.values(pillarScores(POWER_DATA[code]))) {
				expect(value).toBeGreaterThanOrEqual(0);
				expect(value).toBeLessThanOrEqual(100);
			}
		}
	});
});
