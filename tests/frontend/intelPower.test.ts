import { describe, expect, test } from 'bun:test';
import { POWER_DATA, POWER_WEIGHTS, powerIndex, pillarScores } from '#lib/intel/power.js';

describe('MNPX power index', () => {
	test('weights add up to one', () => {
		const total = Object.values(POWER_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
		expect(total).toBeCloseTo(1, 10);
	});

	test('Germany lands at 38.0 as recorded in POWER_INDEX.md', () => {
		const result = powerIndex('DE');
		expect(result).not.toBeNull();
		expect(result!.score).toBe(38);
		expect(Math.round(result!.pillars.outlays)).toBe(34);
		expect(Math.round(result!.pillars.forces)).toBe(9);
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
