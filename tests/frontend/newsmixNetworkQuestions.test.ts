import { describe, expect, test } from 'bun:test';
import { EMPTY_MAP, type NetworkMap } from '#lib/newsmix/networkMap.js';
import {
	answers,
	communityFigures,
	isQuestion,
	otherCommunities,
	passing
} from '#lib/newsmix/networkQuestions.js';
import type { NetworkEdge, NetworkNode } from '#lib/newsmix/types.js';

const node = (id: number, extra: Partial<NetworkNode> = {}): NetworkNode => ({
	id,
	name: `Channel ${id}`,
	username: null,
	region: null,
	regions: [],
	language: null,
	category: null,
	official: false,
	avatar: null,
	inFeeds: true,
	tracked: true,
	posts: 0,
	cited: 0,
	citing: 0,
	citedBy: 0,
	influence: 0,
	reliability: null,
	corroborated: null,
	original: null,
	subscribers: null,
	community: 0,
	x: 0,
	y: 0,
	...extra
});
const link = (from: number, to: number, weight = 1): NetworkEdge => [from, to, weight, 0];
const map = (extra: Partial<NetworkMap>): NetworkMap => ({ ...EMPTY_MAP, ...extra });

describe('answers', () => {
	test('ranks by channels that cite, not by how often they do', () => {
		const { cited } = answers(
			map({
				nodes: [
					node(1, { citedBy: 2, cited: 500 }),
					node(2, { citedBy: 9, cited: 12 }),
					node(3, { citedBy: 9, cited: 40 }),
					node(4)
				]
			})
		);
		expect(cited).toEqual([
			{ id: 3, value: 9, side: 40 },
			{ id: 2, value: 9, side: 12 },
			{ id: 1, value: 2, side: 500 }
		]);
	});

	test('small means an audience in the lower half, and needs enough known ones', () => {
		const nodes = Array.from({ length: 9 }, (_, i) =>
			node(i + 1, { subscribers: (i + 1) * 1000, citedBy: i < 5 ? 3 : 20 })
		);
		const { small } = answers(map({ nodes }));
		// Half of the audiences are at or below 5000; a draw goes to the smaller channel.
		expect(small.map((entry) => entry.id)).toEqual([1, 2, 3, 4, 5]);
		expect(small[0]).toEqual({ id: 1, value: 3, side: 1000 });
		expect(answers(map({ nodes: nodes.slice(0, 7) })).small).toEqual([]);
	});

	test('own channels answer only who feeds them', () => {
		const result = answers(
			map({
				nodes: [
					node(1, { citing: 4, citedBy: 1, cited: 4 }),
					node(2, { citing: 4, citedBy: 1, cited: 4 }),
					node(5, { citedBy: 2, cited: 2, community: -1 })
				],
				edges: [
					[1, 5, 1, 400],
					[2, 5, 1, 40],
					[1, 2, 4, 0],
					[2, 1, 4, 0]
				],
				hubs: [5],
				routes: 2
			})
		);
		expect(result.feeds).toEqual([{ id: 5, value: 2, side: 440 }]);
		expect(result.cited.map((entry) => entry.id)).toEqual([1, 2]);
		expect(result.relays).toEqual([
			{ id: 1, value: 4, side: 1 },
			{ id: 2, value: 4, side: 1 }
		]);
	});

	test('names what is cited but missing from the feeds', () => {
		const { outside } = answers(
			map({
				nodes: [
					node(1, { citedBy: 9 }),
					node(2, { citedBy: 3, cited: 8, inFeeds: false, tracked: false }),
					node(3, { citedBy: 4, cited: 5, inFeeds: false }),
					node(4, { inFeeds: false })
				]
			})
		);
		expect(outside.map((entry) => entry.id)).toEqual([3, 2]);
	});

	test('an empty network has no answers', () => {
		for (const rows of Object.values(answers(EMPTY_MAP))) expect(rows).toEqual([]);
	});
});

describe('passing', () => {
	test('the middle of a line carries every chain', () => {
		const share = passing([1, 2, 3], [link(1, 2), link(3, 2)]);
		expect(share.get(2)).toBe(1);
		expect(share.get(1)).toBe(0);
	});

	test('equally short chains share the credit', () => {
		// A square: from 1 to 3 there are two ways, over 2 and over 4.
		const share = passing([1, 2, 3, 4], [link(1, 2), link(2, 3), link(3, 4), link(4, 1)]);
		for (const id of [1, 2, 3, 4]) expect(share.get(id)).toBeCloseTo(1 / 6);
	});

	test('counts a pair once however often it is linked, and ignores strangers', () => {
		const share = passing([1, 2, 3], [link(1, 2, 9), link(2, 1), link(2, 3), link(3, 99)]);
		expect(share.get(2)).toBe(1);
		expect(share.has(99)).toBe(false);
	});
});

describe('communities', () => {
	const nodes = [
		node(1, { community: 0 }),
		node(2, { community: 0 }),
		node(3, { community: 1 }),
		node(4, { community: 2 }),
		node(5, { community: -1 })
	];
	const edges = [link(1, 2, 10), link(1, 3, 4), link(4, 1, 2), link(5, 2, 1), link(3, 1, 1)];

	test('counts the other communities a channel links with', () => {
		const others = otherCommunities(nodes, edges);
		expect(others.get(1)).toBe(2);
		expect(others.get(3)).toBe(1);
		// A loosely linked channel is no community, but it can link with one.
		expect(others.get(2)).toBeUndefined();
		expect(others.get(5)).toBe(1);
	});

	test('tells what stays inside from what crosses the edge', () => {
		const figures = communityFigures(nodes, edges);
		expect(figures.get(0)).toEqual({ inside: 10, across: 8 });
		expect(figures.get(1)).toEqual({ inside: 0, across: 5 });
		expect(figures.has(-1)).toBe(false);
	});
});

test('isQuestion only knows the questions', () => {
	expect(isQuestion('bridges')).toBe(true);
	expect(isQuestion('constructor')).toBe(false);
	expect(isQuestion(null)).toBe(false);
});
