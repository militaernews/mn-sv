import { describe, expect, test } from 'bun:test';
import {
	formatPoint,
	fromMgrs,
	parsePoint,
	toMgrs,
	toUtm,
	wrapLng
} from '../../frontend/src/lib/geo/coords.ts';

const near = (point: { lat: number; lng: number } | null, lat: number, lng: number, by = 1e-4) => {
	expect(point).not.toBeNull();
	expect(Math.abs(point!.lat - lat)).toBeLessThan(by);
	expect(Math.abs(point!.lng - lng)).toBeLessThan(by);
};

describe('military grid', () => {
	test('matches published references', () => {
		expect(toMgrs(42, -93)).toBe('15T WG 00000 49776');
		// Eiffel Tower: UTM 31U 448251 5411943.
		const { zone, easting, northing } = toUtm(48.858222, 2.2945);
		expect(zone).toBe(31);
		expect(Math.abs(easting - 448251)).toBeLessThan(10);
		expect(Math.abs(northing - 5411943)).toBeLessThan(15);
		expect(toMgrs(48.858222, 2.2945)).toStartWith('31U DQ 482');
	});

	test('the zones for Norway and Svalbard are wider', () => {
		expect(toMgrs(60.39, 5.32)).toStartWith('32V');
		expect(toMgrs(78.22, 15.65)).toStartWith('33X');
	});

	test('comes back to the same place, in both halves of the globe', () => {
		for (const [lat, lng] of [
			[48.8827, 37.9248],
			[50.45, 30.52],
			[-33.8568, 151.2153],
			[-54.8, -68.3],
			[0.5, 32.6],
			[-0.5, 32.6],
			[71.2, 25.8],
			[15.5, 32.5]
		])
			near(fromMgrs(toMgrs(lat, lng)), lat, lng, 2e-5);
	});

	test('a short reference means the middle of its square', () => {
		const point = fromMgrs('37U DQ 12')!;
		expect(toMgrs(point.lat, point.lng, 1)).toBe('37U DQ 1 2');
		expect(toMgrs(point.lat, point.lng, 2)).toBe('37U DQ 15 25');
	});

	test('rejects what is no grid reference', () => {
		for (const text of [
			'37U DQ 123',
			'61U DQ 12 34',
			'37I DQ 12 34',
			'37U IO 12 34',
			'Bakhmut',
			''
		])
			expect(fromMgrs(text)).toBeNull();
		expect(toMgrs(88, 10)).toBe('');
	});
});

describe('reading a place', () => {
	test('decimal numbers, with points or commas', () => {
		for (const text of [
			'48.8827, 37.9248',
			'48.8827 37.9248',
			'48,8827 37,9248',
			'48,8827; 37,9248',
			'(48.8827, 37.9248)',
			'48.8827° / 37.9248°',
			'48.8827N 37.9248E',
			'N48.8827 E37.9248',
			'lat: 48.8827 N, lon: 37.9248 E'
		])
			near(parsePoint(text), 48.8827, 37.9248);
		near(parsePoint('48, 37'), 48, 37);
		near(parsePoint('-33.8568, 151.2153'), -33.8568, 151.2153);
		near(parsePoint('33.8568 S 70.6 W'), -33.8568, -70.6);
	});

	test('degrees, minutes and seconds', () => {
		for (const text of [
			`48°52'57.7"N 37°55'29.3"E`,
			'48°52′57.7″N, 37°55′29.3″E',
			`N 48° 52' 57.7" E 37° 55' 29.3"`,
			'48 52 57.7 N 37 55 29.3 E',
			`48°52.962'N 37°55.488'E`
		])
			near(parsePoint(text), 48.8827, 37.9248);
	});

	test('grid references', () => {
		near(parsePoint('15TWG0000049776'), 42, -93);
		near(parsePoint('15T WG 00000 49776'), 42, -93);
	});

	test('links to other maps', () => {
		for (const [link, lat, lng, zoom] of [
			['https://www.google.com/maps/@48.8827,37.9248,13z', 48.8827, 37.9248, 13],
			[
				'https://www.google.com/maps/place/Foo/@48.1,37.1,17z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d48.8827!4d37.9248',
				48.8827,
				37.9248,
				17
			],
			['https://www.openstreetmap.org/#map=13/48.8827/37.9248', 48.8827, 37.9248, 13],
			['https://www.openstreetmap.org/?mlat=48.8827&mlon=37.9248', 48.8827, 37.9248, undefined],
			['https://yandex.com/maps/?ll=37.9248%2C48.8827&z=13', 48.8827, 37.9248, 13],
			['https://maps.apple.com/?ll=48.8827,37.9248&z=13', 48.8827, 37.9248, 13],
			['https://maps.google.com/?q=48.8827,37.9248', 48.8827, 37.9248, undefined],
			['https://www.bing.com/maps?cp=48.8827~37.9248&lvl=13', 48.8827, 37.9248, 13],
			['geo:48.8827,37.9248?z=13', 48.8827, 37.9248, 13],
			['Look here: https://www.google.com/maps/@48.8827,37.9248,13z', 48.8827, 37.9248, 13]
		] as const) {
			const point = parsePoint(link);
			near(point, lat, lng);
			expect(point!.zoom).toBe(zoom as number);
		}
	});

	test('names and nonsense are not coordinates', () => {
		for (const text of [
			'Bakhmut',
			'95, 10',
			'10, 190',
			'Straße 12',
			'https://example.org',
			'%',
			'12'
		])
			expect(parsePoint(text)).toBeNull();
	});
});

describe('writing a place', () => {
	test('in each format', () => {
		expect(formatPoint(48.8827, 37.9248)).toBe('48.88270, 37.92480');
		expect(formatPoint(48.8827, 37.9248, 'dms')).toBe(`48°52'57.7"N 37°55'29.3"E`);
		expect(formatPoint(-33.8568, -70.6, 'dms')).toBe(`33°51'24.5"S 70°36'00.0"W`);
		expect(formatPoint(42, -93, 'mgrs')).toBe('15T WG 00000 49776');
		expect(formatPoint(88, 10, 'mgrs')).toBe('88.00000, 10.00000');
	});

	test('sixty seconds become the next minute', () => {
		expect(formatPoint(10.99999999, 0, 'dms')).toBe(`11°00'00.0"N 0°00'00.0"E`);
	});

	test('what is written can be read again', () => {
		for (const format of ['decimal', 'dms', 'mgrs'] as const)
			near(parsePoint(formatPoint(-12.3456, 130.9876, format)), -12.3456, 130.9876, 3e-5);
	});

	test('the date line', () => {
		expect(wrapLng(190)).toBe(-170);
		expect(wrapLng(-190)).toBe(170);
		expect(formatPoint(10, 370)).toBe('10.00000, 10.00000');
	});
});
