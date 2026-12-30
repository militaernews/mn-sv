import { describe, expect, test } from 'bun:test';
import {
	factorOf,
	matchesFor,
	pairLinks,
	pairMonths,
	startingPairs,
	verdict,
	versusBars
} from '#lib/newsmix/compare.js';

describe('two channels side by side', () => {
	test('the bars are measured against the larger value', () => {
		expect(versusBars(200, 50)).toEqual({ a: 1, b: 0.25 });
		expect(versusBars(null, 50)).toEqual({ a: 0, b: 1 });
		expect(versusBars(0, 0)).toEqual({ a: 0, b: 0 });
		// Small, but not nothing: a sliver stays visible.
		expect(versusBars(1, 100_000).a).toBe(0.01);
	});

	test('names a factor only where one makes sense', () => {
		expect(factorOf(300, 100)).toBe(3);
		expect(factorOf(100, 300)).toBe(3);
		expect(factorOf(5, 5)).toBeNull();
		expect(factorOf(5, 0)).toBeNull();
		expect(factorOf(null, 4)).toBeNull();
	});

	test('counts who leads, leaves out posts and missing figures, and finds the widest gap', () => {
		expect(
			verdict([
				{ key: 'subscribers', a: 1000, b: 4000 },
				{ key: 'cited', a: 90, b: 10 },
				{ key: 'citing', a: 5, b: 5 },
				{ key: 'posts', a: 1, b: 9000 },
				{ key: 'er', a: null, b: 3 },
				{ key: 'score', a: 5, b: 1 }
			])
		).toEqual({ a: 2, b: 1, total: 4, widest: { key: 'cited', side: 'a', factor: 9 } });
	});

	test('small differences are no gap worth naming', () => {
		expect(verdict([{ key: 'cited', a: 11, b: 10 }]).widest).toBeNull();
		expect(verdict([])).toEqual({ a: 0, b: 0, total: 0, widest: null });
	});
});

describe('how two channels are connected', () => {
	const edge = (citing_id: number, cited_id: number, weight: number) => ({
		citing_id,
		cited_id,
		weight
	});

	test('citations between them, and who cites one or both', () => {
		const edges = [
			edge(1, 2, 7),
			edge(2, 1, 3),
			edge(1, 1, 50),
			edge(5, 1, 4),
			edge(6, 1, 1),
			edge(6, 2, 2),
			edge(7, 2, 9),
			edge(8, 1, 5),
			edge(8, 2, 5),
			edge(9, 3, 9)
		];
		expect(pairLinks(edges, 1, 2)).toEqual({
			aCitesB: 7,
			bCitesA: 3,
			onlyA: 1,
			both: 2,
			onlyB: 1,
			shared: [
				{ channelId: 8, citations: 10 },
				{ channelId: 6, citations: 3 }
			]
		});
	});
});

describe('what to compare', () => {
	const channel = (channelId: number, patch: Record<string, unknown> = {}) => ({
		channelId,
		regions: ['🇺🇦'],
		category: 'osint',
		language: 'English',
		subscribers: 10_000 as number | null,
		cited: 0,
		quietSince: null as number | null,
		...patch
	});

	test('the same country and kind come first, then the closest audience', () => {
		const to = channel(1);
		const found = matchesFor(
			to,
			[
				to,
				channel(2, { regions: ['🇵🇱'], category: 'news', language: 'Polish' }),
				channel(3, { subscribers: 900_000 }),
				channel(4, { subscribers: 12_000 }),
				channel(5, { quietSince: 1 }),
				channel(6, { regions: ['UA'], category: 'news' })
			],
			3
		);
		expect(found.map((item) => item.channelId)).toEqual([4, 3, 6]);
	});

	test('offers the two most cited channels of the largest countries', () => {
		const pairs = startingPairs(
			[
				channel(1, { cited: 5 }),
				channel(2, { cited: 50 }),
				channel(3, { cited: 20 }),
				channel(4, { regions: ['🇵🇱'], cited: 90 }),
				channel(5, { regions: ['🇵🇱'], cited: 80 }),
				channel(6, { regions: ['🇮🇱'], cited: 999 }),
				channel(7, { cited: 900, quietSince: 1 })
			],
			4
		);
		expect(pairs.map(({ region, a, b }) => [region, a.channelId, b.channelId])).toEqual([
			['UA', 2, 3],
			['PL', 4, 5]
		]);
	});
});

describe('two histories on one time axis', () => {
	const month = (year: number, index: number) => Date.UTC(year, index) / 1000;

	test('fills gaps with zero, but not the time before and after a channel', () => {
		const rows = pairMonths(
			[
				{ month: month(2025, 10), posts: 4 },
				{ month: month(2026, 1), posts: 8 }
			],
			[{ month: month(2026, 0), posts: 3 }]
		);
		expect(rows).toEqual([
			{ month: month(2025, 10), a: 4, b: null },
			{ month: month(2025, 11), a: 0, b: null },
			{ month: month(2026, 0), a: 0, b: 3 },
			{ month: month(2026, 1), a: 8, b: null }
		]);
	});

	test('one empty side or none at all', () => {
		expect(pairMonths([{ month: month(2026, 0), posts: 2 }], [])).toEqual([
			{ month: month(2026, 0), a: 2, b: null }
		]);
		expect(pairMonths([], [])).toEqual([]);
	});
});
