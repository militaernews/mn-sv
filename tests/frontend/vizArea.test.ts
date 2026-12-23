/** The part of a picture that is searched. */
import { describe, expect, test } from 'bun:test';
import {
	WHOLE,
	between,
	dragged,
	equal,
	isWhole,
	keyed,
	pixels,
	type Area
} from '#lib/viz/area.js';

const middle: Area = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
const near = (area: Area | null, expected: Area) => {
	for (const side of ['x', 'y', 'w', 'h'] as const) {
		expect(area![side]).toBeCloseTo(expected[side], 6);
	}
};

describe('the marked part', () => {
	test('moves without leaving the picture', () => {
		near(dragged(middle, 'move', 0.1, -0.1), { x: 0.35, y: 0.15, w: 0.5, h: 0.5 });
		near(dragged(middle, 'move', 9, -9), { x: 0.5, y: 0, w: 0.5, h: 0.5 });
	});

	test('is resized at its sides and corners', () => {
		near(dragged(middle, 'e', 0.1, 0.4), { x: 0.25, y: 0.25, w: 0.6, h: 0.5 });
		near(dragged(middle, 'nw', 0.1, 0.1), { x: 0.35, y: 0.35, w: 0.4, h: 0.4 });
		near(dragged(middle, 'se', 9, 9), { x: 0.25, y: 0.25, w: 0.75, h: 0.75 });
	});

	test('never turns inside out', () => {
		const small = dragged(middle, 'w', 9, 0);
		expect(small.w).toBeCloseTo(0.08, 6);
		expect(small.x + small.w).toBeCloseTo(0.75, 6);
	});

	test('is drawn from any corner to any other', () => {
		near(between(0.8, 0.7, 0.2, 0.1), { x: 0.2, y: 0.1, w: 0.6, h: 0.6 });
		near(between(0.5, 0.5, 4, 4), { x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
	});

	test('is everything again after a tap', () => {
		expect(between(0.4, 0.4, 0.41, 0.42)).toBe(WHOLE);
		expect(isWhole(WHOLE)).toBe(true);
		expect(isWhole(middle)).toBe(false);
	});

	test('follows the arrow keys', () => {
		near(keyed(middle, 'ArrowRight', false), { ...middle, x: 0.27 });
		near(keyed(middle, 'ArrowUp', true), { ...middle, h: 0.48 });
		expect(keyed(middle, 'Enter', false)).toBeNull();
	});

	test('is the same when nothing visible changed', () => {
		expect(equal(middle, { ...middle, x: 0.2508 })).toBe(true);
		expect(equal(middle, { ...middle, w: 0.51 })).toBe(false);
	});
});

test('the cut-out has whole pixels and at least one', () => {
	expect(pixels(WHOLE, 640, 441)).toEqual({ x: 0, y: 0, w: 640, h: 441 });
	expect(pixels(middle, 3, 3)).toEqual({ x: 1, y: 1, w: 2, h: 2 });
	expect(pixels({ x: 0.99, y: 0.99, w: 0.01, h: 0.01 }, 10, 10)).toEqual({
		x: 9,
		y: 9,
		w: 1,
		h: 1
	});
});
