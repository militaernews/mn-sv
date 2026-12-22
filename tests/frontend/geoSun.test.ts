import { describe, expect, test } from 'bun:test';
import {
	dayOf,
	elevationFor,
	shadowDays,
	shadowDirection,
	shadowLength,
	shadowTimes,
	sunAt,
	sunDay,
	turn
} from '../../frontend/src/lib/geo/sun.ts';

/** Sunrise and sunset of this day and place as published by the SunCalc library. */
const PLACE = { lat: 50.5, lng: 30.5 };
const DATE = Date.UTC(2013, 2, 5);
const minutesApart = (a: number | null, b: string) => Math.abs((a ?? NaN) - Date.parse(b)) / 60_000;

describe('position of the sun', () => {
	test('agrees with the formula of the Astronomical Almanac', () => {
		for (const [time, lat, lng, azimuth, elevation] of [
			[DATE, 50.5, 30.5, 36.953, -39.95],
			[Date.UTC(2026, 4, 12, 13, 20), 48.59, 38, 258.8, 33.986],
			[Date.UTC(2026, 11, 22, 9), 48.59, 38, 173.62, 17.732],
			[Date.UTC(2026, 6, 1, 20), -33.86, 151.2, 70.43, -12.443]
		]) {
			const sun = sunAt(time, { lat, lng });
			expect(Math.abs(sun.azimuth - azimuth)).toBeLessThan(0.02);
			// The air lifts the sun a little; the Almanac leaves that out.
			expect(Math.abs(sun.elevation - elevation)).toBeLessThan(0.06);
		}
	});

	test('stands overhead at the equator on the equinox', () => {
		const noon = sunDay(Date.UTC(2026, 2, 20), { lat: 0, lng: 0 }).noon;
		expect(sunAt(noon, { lat: 0, lng: 0 }).elevation).toBeGreaterThan(89.4);
	});

	test('stands in the south at noon in the north, and the other way round', () => {
		const north = { lat: 48.6, lng: 38 };
		const south = { lat: -33.9, lng: 151.2 };
		expect(sunAt(sunDay(DATE, north).noon, north).azimuth).toBeCloseTo(180, 0);
		expect(Math.abs(turn(0, sunAt(sunDay(DATE, south).noon, south).azimuth))).toBeLessThan(0.6);
	});
});

describe('a day', () => {
	test('sunrise, noon and sunset', () => {
		const day = sunDay(DATE, PLACE);
		expect(minutesApart(day.rise, '2013-03-05T04:34:56Z')).toBeLessThan(2);
		expect(minutesApart(day.set, '2013-03-05T15:46:57Z')).toBeLessThan(2);
		expect(minutesApart(day.noon, '2013-03-05T10:10:57Z')).toBeLessThan(2);
		expect(day.always).toBeNull();
	});

	test('polar day and polar night', () => {
		const svalbard = { lat: 78.2, lng: 15.6 };
		expect(sunDay(Date.UTC(2026, 5, 21), svalbard)).toMatchObject({ rise: null, always: 'up' });
		expect(sunDay(Date.UTC(2026, 11, 21), svalbard)).toMatchObject({ set: null, always: 'down' });
	});

	test('far from Greenwich the day still has both ends', () => {
		for (const lng of [-170, -100, 100, 175]) {
			const day = sunDay(Date.UTC(2026, 3, 10), { lat: 35, lng });
			expect(day.rise).not.toBeNull();
			expect(day.set).not.toBeNull();
			expect(day.set! - day.rise!).toBeGreaterThan(12 * 3_600_000);
		}
	});
});

describe('shadows', () => {
	test('length and direction', () => {
		expect(shadowLength(2, 45)).toBeCloseTo(2, 6);
		expect(shadowLength(2, -3)).toBeNull();
		expect(shadowDirection(200)).toBe(20);
		expect(elevationFor(1, 1)).toBeCloseTo(45, 6);
		expect(turn(350, 10)).toBe(20);
	});

	test('finds the time of a photo from the shadow on it', () => {
		const time = Date.UTC(2026, 4, 12, 13, 20);
		const place = { lat: 48.59, lng: 38 };
		const sun = sunAt(time, place);
		const times = shadowTimes(dayOf(time), place, {
			direction: shadowDirection(sun.azimuth),
			ratio: shadowLength(1, sun.elevation)
		});
		expect(times.direction.some((t) => Math.abs(t - time) < 60_000)).toBe(true);
		// The same length comes twice a day: before and after noon.
		expect(times.length).toHaveLength(2);
		expect(times.length.some((t) => Math.abs(t - time) < 60_000)).toBe(true);
	});

	test('direction and length together give the season', () => {
		const time = Date.UTC(2026, 3, 18, 7, 40);
		const place = { lat: 48.59, lng: 38 };
		const sun = sunAt(time, place);
		const days = shadowDays(
			2026,
			place,
			shadowDirection(sun.azimuth),
			shadowLength(1, sun.elevation)!
		);
		expect(days.length).toBeGreaterThan(0);
		expect(days.some((fit) => Math.abs(fit.time - time) < 3 * 86_400_000)).toBe(true);
	});

	test('an impossible shadow fits no day', () => {
		// Pointing south at noon length: the sun never stands in the north there.
		expect(shadowDays(2026, { lat: 48.6, lng: 38 }, 180, 0.5)).toEqual([]);
	});
});
