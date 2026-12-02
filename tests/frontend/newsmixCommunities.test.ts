import { describe, expect, test } from 'bun:test';
import { detectCommunities, modularity, symmetrise } from '#lib/newsmix/communities.js';
import {
	blobPath,
	bubbleRadius,
	convexHull,
	GAP,
	MAX_RADIUS,
	MIN_RADIUS,
	packBubbles
} from '#lib/newsmix/bubbleLayout.js';

/** Two dense groups of five (1–5, 11–15) joined by one weak link. */
function twoGroups() {
	const links: { from: number; to: number; weight: number }[] = [];
	for (const base of [0, 10])
		for (let a = 1; a <= 5; a++)
			for (let b = a + 1; b <= 5; b++) links.push({ from: base + a, to: base + b, weight: 4 });
	links.push({ from: 5, to: 11, weight: 1 });
	const ids = [1, 2, 3, 4, 5, 11, 12, 13, 14, 15];
	return { ids, links };
}

describe('symmetrise', () => {
	test('adds both directions and drops self links', () => {
		const pairs = symmetrise([
			{ from: 2, to: 1, weight: 3 },
			{ from: 1, to: 2, weight: 2 },
			{ from: 3, to: 3, weight: 9 }
		]);
		expect(pairs.get(1)?.get(2)).toBe(5);
		expect(pairs.has(3)).toBe(false);
	});
});

describe('detectCommunities', () => {
	test('finds two dense groups joined by a weak link', () => {
		const { ids, links } = twoGroups();
		const { of, count } = detectCommunities(ids, links);
		expect(count).toBe(2);
		const first = of.get(1);
		for (const id of [2, 3, 4, 5]) expect(of.get(id)).toBe(first!);
		const second = of.get(11);
		expect(second).not.toBe(first!);
		for (const id of [12, 13, 14, 15]) expect(of.get(id)).toBe(second!);
		expect(modularity(of, links)).toBeGreaterThan(0.3);
	});

	test('direction does not matter: a→b counts like b→a', () => {
		const { ids, links } = twoGroups();
		const reversed = links.map((link) => ({ ...link, from: link.to, to: link.from }));
		expect([...detectCommunities(ids, reversed).of]).toEqual([...detectCommunities(ids, links).of]);
	});

	test('is deterministic and numbers communities by size', () => {
		const { ids, links } = twoGroups();
		// A third, smaller group of three.
		const more = [
			...links,
			{ from: 21, to: 22, weight: 5 },
			{ from: 22, to: 23, weight: 5 },
			{ from: 21, to: 23, weight: 5 }
		];
		const all = [...ids, 21, 22, 23];
		const first = detectCommunities(all, more);
		const second = detectCommunities([...all].reverse(), [...more].reverse());
		expect([...first.of.entries()].sort()).toEqual([...second.of.entries()].sort());
		expect(first.count).toBe(3);
		expect(first.of.get(21)).toBe(2);
	});

	test('channels without links are loose (-1)', () => {
		const { of, count } = detectCommunities([1, 2, 3], [{ from: 1, to: 2, weight: 1 }]);
		expect(count).toBe(1);
		expect(of.get(3)).toBe(-1);
		expect(of.get(1)).toBe(0);
	});

	test('handles empty input', () => {
		expect(detectCommunities([], [])).toEqual({ of: new Map(), count: 0 });
		expect(modularity(new Map(), [])).toBe(0);
	});
});

describe('bubbleRadius', () => {
	test('runs from the minimum to the maximum on a square-root scale', () => {
		expect(bubbleRadius(null, 100)).toBe(MIN_RADIUS);
		expect(bubbleRadius(0, 100)).toBe(MIN_RADIUS);
		expect(bubbleRadius(100, 100)).toBe(MAX_RADIUS);
		expect(bubbleRadius(25, 100)).toBeCloseTo(MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) / 2);
		expect(bubbleRadius(5, 0)).toBe(MIN_RADIUS);
	});
});

describe('packBubbles', () => {
	const { ids, links } = twoGroups();
	const { of } = detectCommunities(ids, links);
	const bubbles = [
		...ids.map((id) => ({ id, r: 6 + (id % 5) * 6, community: of.get(id)! })),
		{ id: 99, r: 8, community: -1 }
	];

	test('no two bubbles overlap and all sit inside the bounds', () => {
		const { positions, bounds } = packBubbles(bubbles, links);
		expect(positions.size).toBe(bubbles.length);
		for (let i = 0; i < bubbles.length; i++) {
			const a = bubbles[i];
			const pa = positions.get(a.id)!;
			expect(pa.x - a.r).toBeGreaterThanOrEqual(0);
			expect(pa.y - a.r).toBeGreaterThanOrEqual(0);
			expect(pa.x + a.r).toBeLessThanOrEqual(bounds.w);
			expect(pa.y + a.r).toBeLessThanOrEqual(bounds.h);
			for (let j = i + 1; j < bubbles.length; j++) {
				const b = bubbles[j];
				const pb = positions.get(b.id)!;
				expect(Math.hypot(pa.x - pb.x, pa.y - pb.y)).toBeGreaterThanOrEqual(a.r + b.r);
			}
		}
	});

	test('is deterministic', () => {
		const first = packBubbles(bubbles, links);
		const second = packBubbles([...bubbles].reverse(), [...links].reverse());
		expect([...first.positions.entries()].sort()).toEqual([...second.positions.entries()].sort());
		expect(first.bounds).toEqual(second.bounds);
	});

	test('keeps a community together and apart from the other', () => {
		const { positions } = packBubbles(bubbles, links);
		const centre = (group: number[]) => {
			const points = group.map((id) => positions.get(id)!);
			return {
				x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
				y: points.reduce((sum, p) => sum + p.y, 0) / points.length
			};
		};
		const a = centre([1, 2, 3, 4, 5]);
		const b = centre([11, 12, 13, 14, 15]);
		// Every member is closer to its own community's centre than to the other's.
		for (const id of [1, 2, 3, 4, 5]) {
			const p = positions.get(id)!;
			expect(Math.hypot(p.x - a.x, p.y - a.y)).toBeLessThan(Math.hypot(p.x - b.x, p.y - b.y));
		}
		for (const id of [11, 12, 13, 14, 15]) {
			const p = positions.get(id)!;
			expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeLessThan(Math.hypot(p.x - a.x, p.y - a.y));
		}
	});

	test('handles empty input and a single bubble', () => {
		expect(packBubbles([], []).positions.size).toBe(0);
		const one = packBubbles([{ id: 1, r: 10, community: -1 }], []);
		expect(one.positions.get(1)).toEqual({ x: 50, y: 50 });
		expect(one.bounds.w).toBe(100);
	});

	test('a strong link pulls two bubbles closer than a weak one', () => {
		const pair = [
			{ id: 1, r: 10, community: 0 },
			{ id: 2, r: 10, community: 0 },
			{ id: 3, r: 10, community: 0 }
		];
		const { positions } = packBubbles(pair, [
			{ from: 1, to: 2, weight: 50 },
			{ from: 1, to: 3, weight: 1 }
		]);
		const distance = (a: number, b: number) =>
			Math.hypot(
				positions.get(a)!.x - positions.get(b)!.x,
				positions.get(a)!.y - positions.get(b)!.y
			);
		expect(distance(1, 2)).toBeLessThan(distance(1, 3));
		expect(distance(1, 2)).toBeGreaterThanOrEqual(20 + GAP - 0.2);
	});
});

describe('outlines', () => {
	test('convex hull drops inner points', () => {
		const hull = convexHull([
			{ x: 0, y: 0 },
			{ x: 10, y: 0 },
			{ x: 10, y: 10 },
			{ x: 0, y: 10 },
			{ x: 5, y: 5 }
		]);
		expect(hull).toHaveLength(4);
		expect(hull).not.toContainEqual({ x: 5, y: 5 });
	});

	test('blob path is a closed curve around the circles', () => {
		const path = blobPath([
			{ x: 0, y: 0, r: 5 },
			{ x: 30, y: 0, r: 5 }
		]);
		expect(path.startsWith('M')).toBe(true);
		expect(path.endsWith('Z')).toBe(true);
		const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
		expect(Math.max(...numbers)).toBeGreaterThanOrEqual(30 + 5 + 10 - 0.5);
		expect(blobPath([])).toBe('');
	});
});
