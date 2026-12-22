/** Coordinate parsing and geodesy used by the converters page. */
import { describe, expect, test } from 'bun:test';
import { bearingDeg, compassPoint, distanceKm, parseLatLon, toDdm, toDms } from '#lib/coords.js';

const berlin = { lat: 52.52, lon: 13.405 };
const paris = { lat: 48.8566, lon: 2.3522 };

describe('parseLatLon', () => {
	test('reads decimal pairs with comma, space or semicolon separators', () => {
		expect(parseLatLon('52.5200, 13.4050')).toEqual(berlin);
		expect(parseLatLon('52.52 13.405')).toEqual({ lat: 52.52, lon: 13.405 });
		expect(parseLatLon('-33.865; 151.21')).toEqual({ lat: -33.865, lon: 151.21 });
	});

	test('reads comma decimals', () => {
		const got = parseLatLon('52,5220 13,4050');
		expect(got).not.toBeNull();
		expect(got!.lat).toBeCloseTo(52.522, 3);
		expect(got!.lon).toBeCloseTo(13.405, 3);
	});

	test('reads degrees, minutes and seconds with hemispheres', () => {
		const got = parseLatLon('52°31′12″ N 13°24′18″ E');
		expect(got).not.toBeNull();
		expect(got!.lat).toBeCloseTo(52.52, 2);
		expect(got!.lon).toBeCloseTo(13.405, 2);
	});

	test('south and west are negative', () => {
		const got = parseLatLon('33°51′54″ S 151°12′36″ W');
		expect(got).not.toBeNull();
		expect(got!.lat).toBeCloseTo(-33.865, 2);
		expect(got!.lon).toBeCloseTo(-151.21, 2);
	});

	test('reads hemisphere letters before the numbers and in either order', () => {
		const before = parseLatLon('N 52°31′12″ E 13°24′18″');
		expect(before!.lat).toBeCloseTo(52.52, 2);
		expect(before!.lon).toBeCloseTo(13.405, 2);
		const swapped = parseLatLon('13°24′18″ E 52°31′12″ N');
		expect(swapped!.lat).toBeCloseTo(52.52, 2);
		expect(swapped!.lon).toBeCloseTo(13.405, 2);
		expect(parseLatLon('52 31 12 S 13 24 18 W')!.lat).toBeCloseTo(-52.52, 2);
	});

	test('rejects two parts on the same axis', () => {
		expect(parseLatLon('52° N 13° N')).toBeNull();
	});

	test('rejects empty, unreadable and out-of-range input', () => {
		expect(parseLatLon('')).toBeNull();
		expect(parseLatLon('nonsense')).toBeNull();
		expect(parseLatLon('52.5')).toBeNull();
		expect(parseLatLon('91, 0')).toBeNull();
		expect(parseLatLon('0, 181')).toBeNull();
	});
});

describe('toDms', () => {
	test('formats both axes with their hemisphere', () => {
		expect(toDms(52.52, 'lat')).toBe('52° 31′ 12.0″ N');
		expect(toDms(13.405, 'lon')).toBe('13° 24′ 18.0″ E');
		expect(toDms(-33.865, 'lat')).toBe('33° 51′ 54.0″ S');
		expect(toDms(-151.21, 'lon')).toBe('151° 12′ 36.0″ W');
	});

	test('carries rounded seconds instead of showing 60″', () => {
		expect(toDms(10.99999, 'lat')).toBe('11° 0′ 0.0″ N');
	});
});

describe('toDdm', () => {
	test('writes degrees and decimal minutes', () => {
		expect(toDdm(52.52, 'lat')).toBe('52° 31.200′ N');
		expect(toDdm(-151.21, 'lon')).toBe('151° 12.600′ W');
		expect(toDdm(10.9999999, 'lat')).toBe('11° 0.000′ N');
	});
});

describe('distanceKm', () => {
	test('matches known great-circle distances', () => {
		expect(distanceKm(berlin, paris)).toBeCloseTo(877.5, 0);
		// A quarter of the equator: half the Earth's circumference.
		expect(distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 90 })).toBeCloseTo(10007.6, 0);
	});

	test('is zero for the same point and symmetric', () => {
		expect(distanceKm(berlin, berlin)).toBe(0);
		expect(distanceKm(berlin, paris)).toBeCloseTo(distanceKm(paris, berlin), 6);
	});
});

describe('bearingDeg', () => {
	test('points north, east and west correctly', () => {
		expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 10, lon: 0 })).toBeCloseTo(0, 3);
		expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: 10 })).toBeCloseTo(90, 3);
		expect(bearingDeg({ lat: 0, lon: 0 }, { lat: 0, lon: -10 })).toBeCloseTo(270, 3);
	});

	test('Berlin to Paris heads west-south-west and wraps at 360', () => {
		expect(bearingDeg(berlin, paris)).toBeCloseTo(247, 0);
		// Across the date line the bearing stays east instead of going negative.
		expect(bearingDeg({ lat: 0, lon: 170 }, { lat: 0, lon: -170 })).toBeCloseTo(90, 3);
	});

	test('is always in 0..360', () => {
		const deg = bearingDeg(paris, berlin);
		expect(deg).toBeGreaterThanOrEqual(0);
		expect(deg).toBeLessThan(360);
	});
});

describe('compassPoint', () => {
	test('maps bearings to 16 wind names', () => {
		expect(compassPoint(0)).toBe('N');
		expect(compassPoint(90)).toBe('E');
		expect(compassPoint(247)).toBe('WSW');
		expect(compassPoint(180)).toBe('S');
		// Wraps back to north instead of falling off the list.
		expect(compassPoint(350)).toBe('N');
	});

	test('names the winds in the language of the reader', () => {
		expect(compassPoint(67.5, 'de')).toBe('ONO');
		expect(compassPoint(247, 'de')).toBe('WSW');
		expect(compassPoint(225, 'uk')).toBe('ПдЗх');
	});
});
