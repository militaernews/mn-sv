/** The two channel scores behind the badges on the channel page. */
import { describe, expect, test } from 'bun:test';
import { advertiserScore, osintScore } from '#lib/newsmix/scores.js';

describe('advertiserScore', () => {
	test('is bounded and empty without figures', () => {
		expect(advertiserScore({}).score).toBe(0);
		expect(advertiserScore({}).parts).toEqual([]);
	});

	test('grows with reach, interaction and audience', () => {
		const low = advertiserScore({ err: 5, er: 1, posts: 100 }).score;
		const high = advertiserScore({ err: 40, er: 6, posts: 5_000 }).score;
		expect(high).toBeGreaterThan(low);
		expect(advertiserScore({ subscribers: 500_000, err: 50, er: 8 }).score).toBeGreaterThan(
			advertiserScore({ subscribers: 2_000, err: 50, er: 8 }).score
		);
	});

	test('stays in 0..100 and ignores missing figures instead of zeroing', () => {
		for (const input of [
			{ err: 60, er: 10, err24: 40, posts: 1_000_000 },
			{ err: 0, er: 0 },
			{ subscribers: 1 }
		]) {
			const score = advertiserScore(input).score;
			expect(score).toBeGreaterThanOrEqual(0);
			expect(score).toBeLessThanOrEqual(100);
		}
		const partial = advertiserScore({ err: 30 });
		expect(partial.score).toBeGreaterThan(0);
		expect(partial.parts.map((part) => part.key)).toEqual(['reach']);
	});
});

describe('osintScore', () => {
	test('rewards reliability, factuality and being official', () => {
		const base = osintScore({ reliability: 2, factuality: 2, cited: 5, citingChannels: 3 });
		const better = osintScore({ reliability: 5, factuality: 5, cited: 5, citingChannels: 3 });
		expect(better.score).toBeGreaterThan(base.score);
		expect(osintScore({ official: true }).score).toBeGreaterThan(0);
		expect(osintScore({ official: true }).score).toBeGreaterThan(
			osintScore({ official: false }).score
		);
	});

	test('rewards centrality over obscurity', () => {
		const known = osintScore({ cited: 500, citingChannels: 120 });
		const obscure = osintScore({ cited: 1, citingChannels: 1 });
		expect(known.score).toBeGreaterThan(obscure.score);
	});

	test('is deterministic, bounded and never NaN', () => {
		const input = { reliability: 3, factuality: 4, cited: 42, citingChannels: 7, posts: 900 };
		const first = osintScore(input);
		expect(osintScore(input)).toEqual(first);
		expect(first.score).toBeGreaterThanOrEqual(0);
		expect(first.score).toBeLessThanOrEqual(100);
		expect(Number.isFinite(first.score)).toBe(true);
		for (const part of first.parts) {
			expect(Number.isFinite(part.points)).toBe(true);
			expect(part.value).toBeGreaterThanOrEqual(0);
			expect(part.value).toBeLessThanOrEqual(1);
		}
		expect(osintScore({ factuality: 3 }).parts.map((part) => part.key)).toEqual([
			'factuality',
			'official'
		]);
	});
});
