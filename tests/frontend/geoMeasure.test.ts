import { describe, expect, test } from 'bun:test';
import {
	bearing,
	boundsOf,
	destination,
	distance,
	edgesAt,
	fitCamera,
	formatArea,
	formatDistance,
	metresPerPixel,
	middleOf,
	pathLength,
	polygonArea,
	ring,
	roundBelow,
	type LngLat
} from '../../frontend/src/lib/geo/measure.ts';

const KYIV: LngLat = [30.5234, 50.4501];
const MOSCOW: LngLat = [37.6173, 55.7558];

describe('measuring on the globe', () => {
	test('distance and direction between two cities', () => {
		expect(Math.round(distance(KYIV, MOSCOW) / 1000)).toBe(756);
		expect(Math.round(bearing(KYIV, MOSCOW))).toBe(36);
		expect(distance(KYIV, KYIV)).toBe(0);
	});

	test('walking a distance in a direction arrives there', () => {
		const there = destination(KYIV, 300_000, 90);
		expect(distance(KYIV, there)).toBeCloseTo(300_000, 0);
		expect(bearing(KYIV, there)).toBeCloseTo(90, 5);
	});

	test('area of one degree at the equator', () => {
		const square: LngLat[] = [
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 1]
		];
		expect(polygonArea(square) / 1e6).toBeCloseTo(12_364, -1);
		expect(polygonArea([...square].reverse())).toBeCloseTo(polygonArea(square), 3);
		expect(polygonArea(square.slice(0, 2))).toBe(0);
	});

	test('every point of a ring has the same distance', () => {
		for (const point of ring(KYIV, 84_000, 24))
			expect(distance(KYIV, point)).toBeCloseTo(84_000, 0);
	});

	test('the label of a path sits halfway along it', () => {
		const path: LngLat[] = [
			[0, 0],
			[1, 0],
			[4, 0]
		];
		expect(pathLength(path)).toBeCloseTo(distance([0, 0], [4, 0]), 0);
		expect(middleOf(path)[0]).toBeCloseTo(2, 6);
		expect(middleOf([[5, 5]])).toEqual([5, 5]);
	});

	test('the box around points', () => {
		expect(boundsOf([KYIV, MOSCOW])).toEqual([30.5234, 50.4501, 37.6173, 55.7558]);
		expect(boundsOf([])).toBeNull();
	});
});

describe('numbers for people', () => {
	test('distances and areas in fitting units', () => {
		expect(formatDistance(7.25, 'en')).toBe('7.3 m');
		expect(formatDistance(840, 'en')).toBe('840 m');
		expect(formatDistance(1234, 'en')).toBe('1.23 km');
		expect(formatDistance(84_000, 'de')).toBe('84 km');
		expect(formatDistance(1_250_000, 'de')).toBe('1.250 km');
		expect(formatArea(900, 'en')).toBe('900 m²');
		expect(formatArea(25_000, 'en')).toBe('2.5 ha');
		expect(formatArea(3_456_000, 'de')).toBe('3,46 km²');
	});

	test('the scale bar takes a round length that fits', () => {
		expect(roundBelow(137)).toBe(100);
		expect(roundBelow(4_999)).toBe(2_000);
		expect(roundBelow(5_000)).toBe(5_000);
	});

	test('a pixel covers less ground further north', () => {
		expect(metresPerPixel(0, 0)).toBeCloseTo(78_271.5, 0);
		expect(metresPerPixel(60, 10)).toBeCloseTo(metresPerPixel(0, 10) / 2, 3);
	});
});

describe('fitting the camera', () => {
	/** Where a place is in a window of `w` by `h` pixels, as MapLibre draws it. */
	const shown = (
		[lng, lat]: LngLat,
		camera: { lng: number; lat: number; zoom: number },
		bearing: number
	) => {
		const world = 512 * 2 ** camera.zoom;
		const flat = (value: number) => Math.log(Math.tan(Math.PI / 4 + (value * Math.PI) / 360));
		const x = ((lng - camera.lng) / 360) * world;
		const y = ((flat(camera.lat) - flat(lat)) / (2 * Math.PI)) * world;
		const angle = (bearing * Math.PI) / 180;
		return [x * Math.cos(angle) + y * Math.sin(angle), y * Math.cos(angle) - x * Math.sin(angle)];
	};

	test('all places are in the window and touch two of its sides, however it is turned', () => {
		const places: LngLat[] = [KYIV, MOSCOW, [33.6, 45.1]];
		for (const bearing of [0, 37, 90, 200]) {
			const camera = fitCamera(places, 800, 500, bearing);
			const dots = places.map((place) => shown(place, camera, bearing));
			const wide = Math.max(...dots.map(([x]) => Math.abs(x)));
			const high = Math.max(...dots.map(([, y]) => Math.abs(y)));
			expect(wide).toBeLessThan(400.001);
			expect(high).toBeLessThan(250.001);
			expect(Math.min(400 - wide, 250 - high)).toBeCloseTo(0, 3);
		}
	});

	test('a single place is not shown closer than allowed', () => {
		const camera = fitCamera([KYIV], 800, 500);
		expect(camera.zoom).toBe(18.5);
		expect(camera.lng).toBeCloseTo(KYIV[0], 6);
		expect(camera.lat).toBeCloseTo(KYIV[1], 6);
	});

	test('the edges of a window are symmetric around its middle', () => {
		const edges = edgesAt(KYIV[1], KYIV[0], 9);
		const camera = fitCamera(
			[
				[edges[0], edges[1]],
				[edges[2], edges[3]]
			],
			1000,
			600
		);
		// Counted in tiles of 256 pixels, one step more than MapLibre's.
		expect(camera.zoom).toBeCloseTo(8, 6);
		expect(camera.lat).toBeCloseTo(KYIV[1], 6);
		expect(camera.lng).toBeCloseTo(KYIV[0], 6);
	});

	test('a part of a path is measured by length', () => {
		const path: LngLat[] = [
			[0, 0],
			[1, 0],
			[4, 0]
		];
		expect(middleOf(path)[0]).toBeCloseTo(2, 6);
		expect(middleOf(path, 0.25)[0]).toBeCloseTo(1, 6);
		expect(middleOf(path, 1)[0]).toBeCloseTo(4, 6);
	});
});
