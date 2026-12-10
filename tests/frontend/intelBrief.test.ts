import { describe, expect, test } from 'bun:test';
import { brief, level } from '#lib/intel/brief.js';

describe('country brief score', () => {
	test('steady publishing scores high', () => {
		const result = brief({ sources: 10, active: 10, posts: 40, weeks: [10, 10, 10, 10] });
		expect(result.activity).toBe(1);
		expect(result.evenness).toBe(1);
		expect(result.trend).toBe(0.5);
		expect(result.score).toBe(90);
		expect(level(result.score)).toBe('steady');
	});

	test('silence scores low', () => {
		const result = brief({ sources: 10, active: 0, posts: 0, weeks: [0, 0, 0, 0] });
		expect(result.activity).toBe(0);
		expect(result.evenness).toBe(0);
		expect(result.score).toBe(10);
		expect(level(result.score)).toBe('thin');
	});

	test('a declining country scores below a rising one', () => {
		const falling = brief({ sources: 10, active: 5, posts: 100, weeks: [40, 30, 20, 10] });
		const rising = brief({ sources: 10, active: 5, posts: 100, weeks: [10, 20, 30, 40] });
		expect(falling.trend).toBeLessThan(0.5);
		expect(rising.trend).toBeGreaterThan(0.5);
		expect(falling.score).toBeLessThan(rising.score);
	});

	test('no sources at all is thin, not an error', () => {
		const result = brief({ sources: 0, active: 0, posts: 0, weeks: [] });
		expect(result.score).toBe(10);
		expect(level(0)).toBe('thin');
		expect(level(50)).toBe('mixed');
		expect(level(100)).toBe('steady');
	});

	test('ignores broken week values', () => {
		const result = brief({ sources: 4, active: 4, posts: 8, weeks: [2, Number.NaN, 2, -3, 4] });
		expect(result.score).toBeGreaterThan(0);
		expect(Number.isFinite(result.score)).toBe(true);
	});
});
