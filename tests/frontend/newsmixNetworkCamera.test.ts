import { describe, expect, test } from 'bun:test';
import {
	areaOf,
	flight,
	frame,
	toLayout,
	toPixels,
	viewBox,
	within,
	zoomAt
} from '#lib/newsmix/networkCamera.js';

const size = { w: 400, h: 200 };

describe('frame', () => {
	test('shows the whole area in the middle', () => {
		expect(frame({ x: 0, y: 0, w: 100, h: 100 }, size)).toEqual({ x: 50, y: 50, k: 2 });
	});

	test('leaves out what is covered', () => {
		const covered = { top: 0, right: 0, bottom: 100, left: 0 };
		const camera = frame({ x: 0, y: 0, w: 100, h: 100 }, size, covered);
		// 100 pixels are left above the sheet: the area ends where the sheet begins.
		expect(camera.k).toBe(1);
		expect(toPixels(camera, size, 0, 0)).toEqual({ x: 150, y: 0 });
		expect(toPixels(camera, size, 100, 100)).toEqual({ x: 250, y: 100 });
	});

	test('does not enlarge a single bubble without limit', () => {
		expect(frame({ x: 10, y: 10, w: 2, h: 2 }, size, undefined, 3).k).toBe(3);
	});
});

test('areaOf wraps the circles', () => {
	expect(
		areaOf(
			[
				{ x: 0, y: 0, r: 10 },
				{ x: 50, y: 20, r: 5 }
			],
			1
		)
	).toEqual({ x: -11, y: -11, w: 67, h: 37 });
	expect(areaOf([])).toBeNull();
});

test('a pixel and its layout point belong together', () => {
	const camera = { x: 30, y: -20, k: 1.7 };
	const point = toLayout(camera, size, 120, 33);
	const pixel = toPixels(camera, size, point.x, point.y);
	expect(pixel.x).toBeCloseTo(120);
	expect(pixel.y).toBeCloseTo(33);
});

test('zooming keeps what is under the pointer', () => {
	const camera = { x: 30, y: -20, k: 1.7 };
	const before = toLayout(camera, size, 120, 33);
	const after = toLayout(zoomAt(camera, 4, 120, 33, size), size, 120, 33);
	expect(after.x).toBeCloseTo(before.x);
	expect(after.y).toBeCloseTo(before.y);
});

test('viewBox is the visible part', () => {
	expect(viewBox({ x: 50, y: 50, k: 2 }, size)).toBe('-50 0 200 100');
});

test('within keeps the middle on the layout and the scale in its limits', () => {
	const bounds = { x: 0, y: 0, w: 100, h: 80 };
	expect(within({ x: -40, y: 500, k: 99 }, bounds, 0.5, 6)).toEqual({ x: 0, y: 80, k: 6 });
});

describe('flight', () => {
	const from = { x: 0, y: 0, k: 1 };
	const to = { x: 900, y: 300, k: 2 };

	test('starts and ends exactly', () => {
		const { at } = flight(from, to, size);
		expect(at(0)).toEqual(from);
		expect(at(1)).toEqual(to);
		const almost = at(0.9999);
		expect(almost.x).toBeCloseTo(900, 0);
		expect(almost.y).toBeCloseTo(300, 0);
		expect(almost.k).toBeCloseTo(2, 1);
	});

	test('backs off on a long way and only then comes close', () => {
		const { at } = flight(from, to, size);
		expect(at(0.5).k).toBeLessThan(1);
		// And never leaves the straight line.
		expect(at(0.4).y / at(0.4).x).toBeCloseTo(1 / 3);
	});

	test('a pure zoom moves nothing, and no way takes forever', () => {
		const zoom = flight(from, { x: 0, y: 0, k: 4 }, size);
		expect(zoom.at(0.5)).toEqual({ x: 0, y: 0, k: 2 });
		expect(flight(from, { x: 1e6, y: 0, k: 1 }, size).duration).toBe(900);
		expect(flight(from, from, size).duration).toBe(220);
	});
});
