import { describe, expect, test } from 'bun:test';
import { aircraftData, cleanAircraft } from '../../frontend/src/lib/geo/aircraft.ts';
import { heatData, heatTiles, lastDays, readHeat } from '../../frontend/src/lib/geo/heat.ts';
import { readPoints } from '../../frontend/src/lib/geo/mvt.ts';

/* A hand-made tile: enough protobuf to write one layer with point features. */
const varint = (value: number): number[] => {
	const out: number[] = [];
	while (value > 127) {
		out.push((value % 128) | 128);
		value = Math.floor(value / 128);
	}
	return [...out, value];
};
const field = (id: number, wire: number) => varint(id * 8 + wire);
const bytes = (id: number, body: number[]) => [...field(id, 2), ...varint(body.length), ...body];
const text = (id: number, value: string) => bytes(id, [...new TextEncoder().encode(value)]);
const double = (value: number) => {
	const view = new DataView(new ArrayBuffer(8));
	view.setFloat64(0, value, true);
	return [...new Uint8Array(view.buffer)];
};
const zigzag = (value: number) => (value < 0 ? -value * 2 - 1 : value * 2);

const feature = (type: number, tags: number[], geometry: number[]) =>
	bytes(2, [
		...bytes(2, tags.flatMap(varint)),
		...field(3, 0),
		type,
		...bytes(4, geometry.flatMap(varint))
	]);

const tile = new Uint8Array(
	bytes(3, [
		...field(15, 0),
		2,
		...text(1, 'fires'),
		...feature(1, [0, 0, 1, 1], [9, zigzag(1024), zigzag(512)]),
		...feature(1, [1, 2], [17, zigzag(10), zigzag(20), zigzag(-5), zigzag(-10)]),
		...feature(3, [0, 0], [9, 2, 2]),
		...text(3, 'CONFIDENCE'),
		...text(3, 'FRP'),
		...bytes(4, text(1, 'high')),
		...bytes(4, [...field(3, 1), ...double(12.5)]),
		...bytes(4, [...field(5, 0), ...varint(300)]),
		...field(5, 0),
		...varint(2048)
	])
);

describe('vector tiles', () => {
	test('reads positions and properties of points and skips other shapes', () => {
		const points = readPoints(tile);
		expect(points).toHaveLength(3);
		expect(points[0]).toEqual({ x: 0.5, y: 0.25, properties: { CONFIDENCE: 'high', FRP: 12.5 } });
		expect(points[1]).toEqual({ x: 10 / 2048, y: 20 / 2048, properties: { FRP: 300 } });
		expect(points[2]).toEqual({ x: 5 / 2048, y: 10 / 2048, properties: { FRP: 300 } });
	});

	test('an empty tile has no points and a cut one fails loudly', () => {
		expect(readPoints(new Uint8Array())).toEqual([]);
		expect(() => readPoints(tile.subarray(0, 60))).toThrow();
	});
});

describe('heat detections', () => {
	const point = (more: Record<string, string | number>) => {
		const values = {
			LATITUDE: 48.55,
			LONGITUDE: 35.83,
			ACQ_DATE: '2026-12-21',
			ACQ_TIME: '22:35',
			SATELLITE: 'N20',
			FRP: 12.5,
			CONFIDENCE: 'nominal',
			...more
		};
		return new Uint8Array(
			bytes(3, [
				...field(15, 0),
				2,
				...text(1, 'heat'),
				...feature(
					1,
					Object.keys(values).flatMap((_, i) => [i, i]),
					[9, zigzag(1), zigzag(1)]
				),
				...Object.keys(values).flatMap((key) => text(3, key)),
				...Object.values(values).flatMap((value) =>
					bytes(4, typeof value === 'number' ? [...field(3, 1), ...double(value)] : text(1, value))
				),
				...field(5, 0),
				...varint(4096)
			])
		);
	};

	test('keep place, time and power; the same one from two tiles counts once', () => {
		const list = readHeat(point({}));
		expect(list).toEqual([
			expect.objectContaining({
				lat: 48.55,
				lng: 35.83,
				time: '2026-12-21T22:35:00Z',
				power: 12.5,
				confidence: 'nominal'
			})
		]);
		const data = heatData([readHeat(point({ FRP: 90, LATITUDE: 49 })), list, list]);
		expect(data.features.map(({ properties }) => properties.power)).toEqual([12.5, 90]);
	});

	test('drop entries without a usable time', () => {
		expect(readHeat(point({ ACQ_TIME: 'soon' }))).toEqual([]);
	});

	test('few tiles cover any view, and all of them exist', () => {
		for (const view of [
			[22, 44, 40.5, 52.5],
			[37.9, 48.5, 38.1, 48.6],
			[-180, -85, 180, 85],
			[170, 60, 180, 75]
		] as [number, number, number, number][]) {
			const tiles = heatTiles(view);
			expect(tiles.length).toBeGreaterThan(0);
			expect(tiles.length).toBeLessThanOrEqual(4);
			for (const { z, row, col } of tiles) {
				const size = 288 / 2 ** z;
				expect(col * size - 180).toBeLessThan(180);
				expect(90 - row * size).toBeGreaterThan(-90);
			}
			const { z } = tiles[0];
			const size = 288 / 2 ** z;
			expect(Math.min(...tiles.map(({ col }) => col * size - 180))).toBeLessThanOrEqual(view[0]);
			expect(Math.max(...tiles.map(({ row }) => 90 - row * size))).toBeGreaterThanOrEqual(view[3]);
		}
	});

	test('days count backwards in UTC', () => {
		expect(lastDays(3, Date.UTC(2026, 0, 1, 0, 30))).toEqual([
			'2026-01-01',
			'2025-12-31',
			'2025-12-30'
		]);
	});
});

describe('aircraft', () => {
	test('metric units, tidy names, nothing without a fresh place', () => {
		const list = cleanAircraft({
			ac: [
				{
					hex: 'AE01CE',
					flight: 'JAKE11  ',
					r: '62-4134',
					t: 'R135',
					alt_baro: 31000,
					gs: 430.4,
					track: 91.6,
					lat: 54.1,
					lon: 20.2,
					seen_pos: 1.2
				},
				{ hex: 'ae1234', alt_baro: 'ground', lat: 50, lon: 8, flight: '<b>X</b>' },
				{ hex: 'ae9999', lat: 50, lon: 8, seen_pos: 900 },
				{ hex: 'nothex', lat: 50, lon: 8 },
				{ hex: 'ae5555' }
			]
		});
		expect(list).toHaveLength(2);
		expect(list[0]).toMatchObject({
			hex: 'ae01ce',
			callsign: 'JAKE11',
			altitude: 9449,
			speed: 797,
			track: 92,
			age: 1
		});
		expect(list[1]).toMatchObject({ altitude: null, speed: null, callsign: 'bXb' });
		expect(aircraftData(list).features[0].properties.label).toBe('JAKE11\nR135');
		expect(cleanAircraft('nonsense')).toEqual([]);
	});
});
