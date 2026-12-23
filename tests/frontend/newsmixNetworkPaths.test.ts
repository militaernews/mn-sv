import { describe, expect, test } from 'bun:test';
import { chainsBetween } from '#lib/newsmix/networkPaths.js';
import type { NetworkEdge } from '#lib/newsmix/types.js';

const link = (from: number, to: number, weight = 1): NetworkEdge => [from, to, weight, 0];

describe('chainsBetween', () => {
	test('a direct link says who cites whom, and how often', () => {
		const [chain] = chainsBetween([link(1, 2, 5), link(2, 1, 3), link(1, 2, 1)], 1, 2);
		expect(chain.ids).toEqual([1, 2]);
		expect(chain.steps).toEqual([{ from: 1, to: 2, forth: 6, back: 3 }]);
	});

	test('goes along links in either direction', () => {
		const [chain] = chainsBetween([link(2, 1, 4), link(2, 3, 7)], 1, 3);
		expect(chain.ids).toEqual([1, 2, 3]);
		expect(chain.steps).toEqual([
			{ from: 1, to: 2, forth: 0, back: 4 },
			{ from: 2, to: 3, forth: 7, back: 0 }
		]);
	});

	test('prefers few steps, then the chain whose weakest link is strongest', () => {
		const edges = [
			// Two equally short ways; the second has no weak link.
			link(1, 2, 90),
			link(2, 9, 1),
			link(1, 3, 6),
			link(3, 9, 5),
			// Strong, but longer.
			link(1, 4, 99),
			link(4, 5, 99),
			link(5, 9, 99)
		];
		expect(chainsBetween(edges, 1, 9).map((chain) => chain.ids)).toEqual([
			[1, 3, 9],
			[1, 2, 9],
			[1, 4, 5, 9]
		]);
	});

	test('other ways share no channel, and leave out a direct link once it was shown', () => {
		const edges = [link(1, 9), link(1, 2), link(2, 9), link(2, 3), link(3, 9)];
		expect(chainsBetween(edges, 1, 9).map((chain) => chain.ids)).toEqual([
			[1, 9],
			[1, 2, 9]
		]);
		expect(chainsBetween(edges, 1, 9, 1)).toHaveLength(1);
	});

	test('finds nothing between separate groups or from a channel to itself', () => {
		expect(chainsBetween([link(1, 2), link(3, 4)], 1, 4)).toEqual([]);
		expect(chainsBetween([link(1, 2)], 1, 1)).toEqual([]);
		expect(chainsBetween([], 1, 2)).toEqual([]);
	});
});
