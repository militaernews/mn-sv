/** Ranking one channel's figure among all channels. */
import { describe, expect, test } from 'bun:test';
import { duel, rankOf } from '#lib/newsmix/compare.js';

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
