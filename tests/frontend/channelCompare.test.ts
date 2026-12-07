/** Ranking one channel's figure among all channels. */
import { describe, expect, test } from 'bun:test';
import { duel, rankOf, rankPair } from '#lib/newsmix/compare.js';

describe('rankOf', () => {
	test('ranks higher values better', () => {
		const values = [10, 20, 30, 40, 50];
		expect(rankOf(50, values)).toEqual({ rank: 1, total: 5, topShare: 80, verdict: 'better' });
		expect(rankOf(10, values)?.rank).toBe(5);
		expect(rankOf(10, values)?.verdict).toBe('worse');
	});

	test('is level at the median', () => {
		expect(rankOf(30, [10, 20, 30, 40, 50])?.verdict).toBe('level');
	});

	test('ignores missing peers and handles null input', () => {
		const rank = rankOf(5, [null, 1, undefined, 9, 5]);
		expect(rank?.total).toBe(3);
		expect(rank?.rank).toBe(2);
		expect(rankOf(null, [1, 2])).toBeNull();
		expect(rankOf(3, [null, undefined])).toBeNull();
	});

	test('ties share the same rank', () => {
		expect(rankOf(10, [10, 10, 30])?.rank).toBe(2);
		expect(rankOf(10, [10, 10, 30])?.total).toBe(3);
	});
});

describe('rankPair', () => {
	test('compares globally and within the language', () => {
		const pair = rankPair(20, [10, 20, 30, 40], [10, 20, 30]);
		expect(pair.global?.rank).toBe(3);
		expect(pair.language?.rank).toBe(2);
	});

	test('leaves the language percentile out with too few peers', () => {
		const pair = rankPair(20, [10, 20, 30], [10, 20]);
		expect(pair.global?.rank).toBe(2);
		expect(pair.language).toBeNull();
	});

	test('a missing value ranks nowhere', () => {
		expect(rankPair(null, [1, 2, 3], [1, 2, 3])).toEqual({ global: null, language: null });
	});

	test('duels pick the higher side, a tie, or nothing', () => {
		expect(duel(5, 3)).toBe('a');
		expect(duel(3, 5)).toBe('b');
		expect(duel(4, 4)).toBe('tie');
		expect(duel(null, 5)).toBeNull();
		expect(duel(5, null)).toBeNull();
		expect(duel(Number.NaN, 2)).toBeNull();
	});
});
