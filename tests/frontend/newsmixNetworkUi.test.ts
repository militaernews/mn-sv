import { describe, expect, test } from 'bun:test';
import {
	communityColor,
	COMMUNITY_SLOTS,
	initials,
	linkPath,
	partners,
	pickInDirection,
	placeLabels,
	summarise,
	weightSteps
} from '#lib/newsmix/networkUi.js';
import type { NetworkCommunity, NetworkEdge, NetworkNode } from '#lib/newsmix/types.js';

const node = (id: number, extra: Partial<NetworkNode> = {}): NetworkNode => ({
	id,
	name: `Channel ${id}`,
	username: null,
	region: '🇺🇦',
	language: 'English',
	avatar: null,
	inFeeds: true,
	tracked: true,
	posts: 0,
	perDay: null,
	quietSince: null,
	cited: 0,
	citing: 0,
	citedBy: 0,
	influence: id,
	reliability: null,
	corroborated: null,
	original: null,
	subscribers: null,
	community: 0,
	x: 0,
	y: 0,
	...extra
});

describe('communityColor', () => {
	test('uses the palette slots, then a neutral colour', () => {
		expect(communityColor(0)).toBe('var(--nm-c1)');
		expect(communityColor(COMMUNITY_SLOTS - 1)).toBe(`var(--nm-c${COMMUNITY_SLOTS})`);
		expect(communityColor(COMMUNITY_SLOTS)).toBe('var(--nm-other)');
		expect(communityColor(-1)).toBe('var(--nm-other)');
	});
});

describe('linkPath', () => {
	test('runs from edge to edge and bends to opposite sides per direction', () => {
		const a = { x: 0, y: 0, r: 10 };
		const b = { x: 100, y: 0, r: 10 };
		const forward = linkPath(a, b);
		const back = linkPath(b, a);
		const numbers = (path: string) => path.match(/-?\d+(\.\d+)?/g)!.map(Number);
		const [sx, sy, cx, cy, ex, ey] = numbers(forward);
		expect(Math.hypot(sx, sy)).toBeCloseTo(10, 0);
		expect(Math.hypot(ex - 100, ey)).toBeCloseTo(10, 0);
		expect(cx).toBe(50);
		// The two directions bend to different sides of the line.
		expect(Math.sign(cy)).toBe(-Math.sign(numbers(back)[3]));
	});

	test('is empty for touching circles', () => {
		expect(linkPath({ x: 0, y: 0, r: 10 }, { x: 15, y: 0, r: 10 })).toBe('');
	});
});

describe('partners', () => {
	const edges: NetworkEdge[] = [
		[2, 1, 10, 7],
		[3, 1, 4, 0],
		[1, 3, 6, 6],
		[1, 1, 9, 9]
	];

	test('splits incoming and outgoing links with forwards and mentions', () => {
		const { incoming, outgoing } = partners(edges, 1);
		expect(incoming).toEqual([
			{ id: 2, weight: 10, forwards: 7, mentions: 3 },
			{ id: 3, weight: 4, forwards: 0, mentions: 4 }
		]);
		expect(outgoing).toEqual([{ id: 3, weight: 6, forwards: 6, mentions: 0 }]);
	});
});

describe('summarise', () => {
	test('describes each community and lists loose channels last', () => {
		const nodes = [
			node(1, { community: 0, influence: 50 }),
			node(2, { community: 0, influence: 90, region: '🇷🇺', inFeeds: false }),
			node(3, { community: 1 }),
			node(4, { community: 1 }),
			node(5, { community: -1 })
		];
		const communities: NetworkCommunity[] = [
			{ id: 0, lead: 2, size: 2, internal: 5, path: '', labelX: 0, labelY: 0 },
			{ id: 1, lead: 3, size: 2, internal: 1, path: '', labelX: 0, labelY: 0 }
		];
		const edges: NetworkEdge[] = [
			[1, 2, 5, 0],
			[3, 4, 1, 0],
			[1, 3, 7, 2],
			[4, 2, 2, 0]
		];
		const [first, second, loose] = summarise(nodes, edges, communities);
		expect(first.lead?.id).toBe(2);
		expect(first.members.map((n) => n.id)).toEqual([2, 1]);
		expect(first.linkedWith).toEqual([{ id: 1, weight: 9 }]);
		expect(first.outsideFeeds).toBe(1);
		expect(first.regions.map((r) => r.value).sort()).toEqual(['🇷🇺', '🇺🇦']);
		expect(second.linkedWith).toEqual([{ id: 0, weight: 9 }]);
		expect(loose.id).toBe(-1);
		expect(loose.members.map((n) => n.id)).toEqual([5]);
	});
});

describe('placeLabels', () => {
	test('keeps labels in priority order and skips overlapping ones', () => {
		const kept = placeLabels([
			{ id: 1, x: 0, y: 0, width: 40, height: 12 },
			{ id: 2, x: 10, y: 4, width: 40, height: 12 },
			{ id: 3, x: 100, y: 0, width: 40, height: 12 }
		]);
		expect([...kept.keys()]).toEqual([1, 3]);
	});

	test('moves a label to another place before leaving it out', () => {
		const label = { width: 40, height: 12 };
		const kept = placeLabels(
			[
				{ id: 1, x: 0, y: 0, ...label },
				{ id: 2, x: 5, y: 0, ...label, or: [{ x: 5, y: 40 }] },
				{ id: 3, x: 5, y: 0, ...label, or: [{ x: 5, y: 44 }] }
			],
			2,
			[{ x: 200, y: 0, width: 30, height: 30 }]
		);
		expect([...kept]).toEqual([
			[1, 0],
			[2, 1]
		]);
		expect(
			placeLabels([{ id: 4, x: 190, y: 5, ...label }], 2, [{ x: 200, y: 0, ...label }]).size
		).toBe(0);
	});
});

describe('pickInDirection', () => {
	const box = (left: number, top: number, size = 10) => ({
		left,
		top,
		right: left + size,
		bottom: top + size
	});
	const candidates = [
		{ item: 'right-near', rect: box(30, 0) },
		{ item: 'right-far', rect: box(80, 0) },
		{ item: 'right-off-axis', rect: box(15, 40) },
		{ item: 'below', rect: box(0, 30) }
	];

	test('prefers aligned candidates, nearest first', () => {
		expect(pickInDirection(box(0, 0), candidates, 'right')).toBe('right-near');
		expect(pickInDirection(box(0, 0), candidates, 'down')).toBe('below');
	});

	test('falls back to the best off-axis candidate', () => {
		expect(pickInDirection(box(0, 0), [candidates[2]], 'right')).toBe('right-off-axis');
	});

	test('returns null when nothing lies that way', () => {
		expect(pickInDirection(box(0, 0), candidates, 'left')).toBeNull();
		expect(pickInDirection(box(0, 0), candidates, 'up')).toBeNull();
	});
});

describe('weightSteps and initials', () => {
	test('steps stop at the largest weight', () => {
		expect(weightSteps(0)).toEqual([1]);
		expect(weightSteps(12)).toEqual([1, 2, 3, 5, 10]);
	});

	test('initials take the first letters of up to two words', () => {
		expect(initials('Front Report')).toBe('FR');
		expect(initials('рыбарь')).toBe('Р');
		expect(initials('🇺🇦 Ukraine Now')).toBe('UN');
		expect(initials('!!!')).toBe('#');
	});
});
