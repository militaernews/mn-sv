import { describe, expect, test } from 'bun:test';
import { boardBounds, cleanBoard } from '../../frontend/src/lib/geo/board';
import { clockText, fromClock, toClock } from '../../frontend/src/lib/geo/clock';
import { sunDial, type DialInput } from '../../frontend/src/lib/geo/dial';
import { elsewhere } from '../../frontend/src/lib/geo/elsewhere';
import { EXAMPLES } from '../../frontend/src/lib/geo/examples';
import {
	LANDMARK_IDS,
	MOST_HITS,
	landmarkQuery,
	readLandmarks,
	tooWide
} from '../../frontend/src/lib/geo/landmarks';
import type { Edges } from '../../frontend/src/lib/geo/measure';
import { readPhoto } from '../../frontend/src/lib/geo/photo';
import { cleanPlaces } from '../../frontend/src/lib/geo/places';
import { proofBoxes } from '../../frontend/src/lib/geo/proof';
import { decodeMap, encodeMap } from '../../frontend/src/lib/geo/share';
import {
	SOURCES,
	TOPICS,
	cleanLinks,
	knowsPlaces,
	oldLinks,
	readLink,
	sourceAt
} from '../../frontend/src/lib/geo/sources';

const view = { lat: 48.5953, lng: 38.0003, zoom: 11.4 };

describe('example maps', () => {
	test('every example is a complete map in every language', () => {
		for (const example of EXAMPLES)
			for (const lang of ['en', 'de', 'uk'] as const) {
				const board = example.board(lang);
				expect(board.title).toBe(example.name[lang]);
				// Nothing is lost when it is saved and read again.
				expect(cleanBoard(structuredClone(board))?.items).toHaveLength(board.items.length);
				const [west, south, east, north] = boardBounds(board.items)!;
				expect(west).toBeGreaterThan(22);
				expect(east).toBeLessThan(41);
				expect(south).toBeGreaterThan(44);
				expect(north).toBeLessThan(53);
			}
	});

	test('an example survives its own link', async () => {
		const board = EXAMPLES[0].board('en');
		const edges: Edges = [33.12345, 44.5, 34.9, 45.8];
		const shared = await decodeMap(await encodeMap({ board, view: edges }));
		expect(shared?.board.items.map(({ name }) => name)).toEqual(
			board.items.map(({ name }) => name)
		);
		expect(shared?.view).toEqual(edges);
		expect((await decodeMap(await encodeMap({ board, view: null })))?.view).toBeNull();
		expect(await decodeMap('nonsense')).toBeNull();
	});
});

describe('linked maps', () => {
	test('every one is a secure address with a topic, and none is listed twice', () => {
		for (const { url, topic } of SOURCES) {
			expect(readLink(url)).toBe(new URL(url).href);
			expect(TOPICS).toContain(topic);
		}
		expect(new Set(SOURCES.map(({ url }) => url)).size).toBe(SOURCES.length);
	});

	test('sites that can be told where to start open at the same place', () => {
		const google = new URL(sourceAt(SOURCES.find(({ url }) => url.includes('mid='))!.url, view));
		expect(google.searchParams.get('ll')).toBe('48.59530,38.00030');
		expect(google.searchParams.get('z')).toBe('11');
		expect(google.searchParams.get('mid')).toBeTruthy();
		expect(sourceAt('https://deepstatemap.live/en/', view)).toBe(
			'https://deepstatemap.live/en#11/48.59530/38.00030'
		);
		expect(knowsPlaces('https://deepstatemap.live/en/')).toBe(true);
		expect(knowsPlaces('https://militaryland.net/maps/deployment-map')).toBe(false);
	});

	test('own links: only secure addresses, and a Google map in the form that can be embedded', () => {
		expect(readLink('http://example.org/map')).toBeNull();
		expect(readLink('javascript:alert(1)')).toBeNull();
		expect(readLink('not a link')).toBeNull();
		expect(readLink(' example.org/map ')).toBe('https://example.org/map');
		expect(readLink('https://www.google.com/maps/d/u/0/edit?mid=abc123&usp=sharing')).toBe(
			'https://www.google.com/maps/d/embed?mid=abc123'
		);
	});

	test('links from before the rebuild are taken over without the ones that came with the tool', () => {
		const stored = [
			{ name: 'Google Maps', url: 'https://www.google.com/maps/embed?pb=1', isCustom: false },
			{ name: 'Own map', url: 'https://example.org/map', isCustom: true },
			{ name: '', url: 'https://example.org/map', isCustom: true },
			{ name: 'Broken', url: '', isCustom: true }
		];
		expect(oldLinks(stored)).toEqual([{ name: 'Own map', url: 'https://example.org/map' }]);
		expect(oldLinks(null)).toEqual([]);
		expect(cleanLinks([{ url: 'https://example.org/a' }])).toEqual([
			{ name: 'example.org', url: 'https://example.org/a' }
		]);
	});

	test('the same place in other maps: complete addresses, each once', () => {
		const links = elsewhere(view, new Date('2026-12-22T10:20:00Z'));
		expect(new Set(links.map(({ id }) => id)).size).toBe(links.length);
		for (const { href } of links) {
			expect(new URL(href).protocol).toBe('https:');
			expect(href).toContain('48.');
			expect(href).not.toContain('NaN');
		}
	});
});

describe('landmarks', () => {
	const bounds: [number, number, number, number] = [37.8, 48.5, 38.2, 48.7];

	test('one landmark is looked for inside the visible map', () => {
		const query = landmarkQuery(bounds, 'waterTower');
		// Overpass wants south, west, north, east.
		expect(query).toContain('[bbox:48.50000,37.80000,48.70000,38.20000]');
		expect(query).toContain('(nwr["man_made"="water_tower"];)->.a;');
		expect(query).toEndWith(`.a;out center tags ${MOST_HITS + 1};`);
	});

	test('two landmarks near each other', () => {
		const query = landmarkQuery(bounds, 'waterTower', { id: 'church', metres: 300 });
		expect(query).toContain(')->.b;nwr.a(around.b:300);out center');
	});

	test('every landmark gives a query with balanced brackets', () => {
		for (const id of LANDMARK_IDS) {
			const query = landmarkQuery(bounds, id);
			for (const [open, close] of ['()', '[]'].map((pair) => pair.split('')))
				expect(query.split(open).length).toBe(query.split(close).length);
			expect(query.split('"').length % 2).toBe(1);
		}
	});

	test('an area as large as a country is too much for the service', () => {
		expect(tooWide(bounds)).toBe(false);
		expect(tooWide([22, 44, 40, 52])).toBe(true);
	});

	test('answers become places with a name in the reader’s language', () => {
		const raw = {
			elements: [
				{ type: 'node', id: 7, lat: 48.6, lon: 38, tags: { name: 'Вежа', 'name:de': 'Turm' } },
				{ type: 'way', id: 8, center: { lat: 48.61, lon: 38.01 }, tags: {} },
				{ type: 'relation', id: 9 }
			]
		};
		expect(readLandmarks(raw, 'de')).toEqual([
			{ id: 'node/7', at: [38, 48.6], name: 'Turm', href: 'https://www.openstreetmap.org/node/7' },
			{ id: 'way/8', at: [38.01, 48.61], name: '', href: 'https://www.openstreetmap.org/way/8' }
		]);
		expect(() => readLandmarks({ remark: 'busy' }, 'de')).toThrow();
		const late = { elements: [], remark: 'runtime error: Query timed out in "query" at line 1' };
		expect(() => readLandmarks(late, 'de')).toThrow();
		expect(readLandmarks({ elements: [] }, 'de')).toEqual([]);
	});
});

/** A tiny JPEG start with the given EXIF values, in either byte order. */
function photoWith(little: boolean, gps: boolean) {
	const bytes = new Uint8Array(1024);
	const start = 32;
	bytes.set([0xff, 0xd8, 0xff, 0xe1, 0x01, 0x00]);
	bytes.set(new TextEncoder().encode('Exif\0\0'), start - 6);
	const view = new DataView(bytes.buffer, start);
	view.setUint16(0, little ? 0x4949 : 0x4d4d);
	view.setUint16(2, 42, little);
	view.setUint32(4, 8, little);
	let free = 300;
	const row = (table: number, i: number, tag: number, type: number, values: number[] | string) => {
		const at = table + 2 + i * 12;
		const list = typeof values === 'string' ? [...new TextEncoder().encode(`${values}\0`)] : values;
		view.setUint16(at, tag, little);
		view.setUint16(at + 2, type, little);
		view.setUint32(at + 4, list.length, little);
		const size = type === 5 ? 8 : type === 4 ? 4 : 1;
		let place = at + 8;
		if (size * list.length > 4) {
			view.setUint32(at + 8, free, little);
			place = free;
			free += size * list.length;
		}
		list.forEach((value, k) => {
			if (type === 5) {
				view.setUint32(place + k * 8, Math.round(value * 1000), little);
				view.setUint32(place + k * 8 + 4, 1000, little);
			} else if (type === 4) view.setUint32(place, value, little);
			else view.setUint8(place + k, value);
		});
	};
	view.setUint16(8, gps ? 2 : 1, little);
	row(8, 0, 0x8769, 4, [80]);
	if (gps) row(8, 1, 0x8825, 4, [140]);
	view.setUint16(80, 2, little);
	row(80, 0, 0x9003, 2, '2026:05:04 13:37:00');
	row(80, 1, 0x9011, 2, '+03:00');
	if (gps) {
		view.setUint16(140, 5, little);
		row(140, 0, 1, 2, 'N');
		row(140, 1, 2, 5, [48, 35, 43.08]);
		row(140, 2, 3, 2, 'W');
		row(140, 3, 4, 5, [38, 0, 1.08]);
		row(140, 4, 0x11, 5, [271.5]);
	}
	return bytes;
}

describe('photo facts', () => {
	for (const little of [true, false])
		test(`place, direction and time, ${little ? 'little' : 'big'} endian`, () => {
			const facts = readPhoto(photoWith(little, true));
			expect(facts.at!.lat).toBeCloseTo(48.5953, 4);
			expect(facts.at!.lng).toBeCloseTo(-38.0003, 4);
			expect(facts.direction).toBeCloseTo(271.5, 3);
			expect(facts.time).toBe('2026-05-04T13:37:00+03:00');
		});

	test('a photo without a place still tells the time; other files tell nothing', () => {
		expect(readPhoto(photoWith(true, false))).toEqual({
			at: null,
			direction: null,
			time: '2026-05-04T13:37:00+03:00'
		});
		const nothing = { at: null, direction: null, time: null };
		expect(readPhoto(new Uint8Array(0))).toEqual(nothing);
		expect(readPhoto(crypto.getRandomValues(new Uint8Array(4096)))).toEqual(nothing);
		// Cut off in the middle of the block.
		expect(readPhoto(photoWith(true, true).slice(0, 60))).toEqual(nothing);
	});
});

describe('sun dial', () => {
	const input: DialInput = {
		middle: [200, 200],
		radius: 100,
		bearing: 0,
		place: { lat: 50, lng: 30 },
		day: Date.UTC(2026, 5, 21),
		time: Date.UTC(2026, 5, 21, 10),
		clock: () => '12:00',
		north: 'N'
	};
	const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

	test('at noon the sun stands south and the shadow points north', () => {
		const end = (width: number) => {
			const line = sunDial(input).find((mark) => mark.kind === 'path' && mark.width === width)!;
			return line.kind === 'path' ? numbers(line.d).slice(-2) : [];
		};
		const ends = [end(4.5), end(2)];
		expect(ends[0][1]).toBeLessThan(110);
		expect(ends[1][1]).toBeGreaterThan(200);
		// High summer: the sun is closer to the middle than to the edge.
		expect(ends[1][1]).toBeLessThan(250);
	});

	test('a turned map turns the dial with it, and at night there is no shadow', () => {
		const night = sunDial({ ...input, time: Date.UTC(2026, 5, 21, 23) });
		expect(night.length).toBe(sunDial(input).length - 4);
		const turned = sunDial({ ...input, bearing: 90 });
		const north = turned.find((mark) => mark.kind === 'text' && mark.text === 'N')!;
		// With east at the top, north is on the left.
		expect(north.kind === 'text' && north.x).toBeLessThan(90);
	});
});

describe('clocks of other time zones', () => {
	test('summer and winter time are told apart', () => {
		const iso = (day: string, minutes: number, zone: string) =>
			new Date(fromClock(day, minutes, zone)).toISOString().slice(0, 16);
		expect(iso('2026-07-01', 12 * 60, 'Europe/Kyiv')).toBe('2026-07-01T09:00');
		expect(iso('2026-01-01', 12 * 60, 'Europe/Kyiv')).toBe('2026-01-01T10:00');
		expect(iso('2026-07-01', 60, 'Europe/Moscow')).toBe('2026-06-30T22:00');
		expect(iso('2026-07-01', 90, 'UTC')).toBe('2026-07-01T01:30');
	});

	test('there and back, also around the change of the clocks', () => {
		for (const day of ['2026-03-28', '2026-03-29', '2026-10-24', '2026-10-25', '2026-10-26'])
			for (let minutes = 5 * 60; minutes < 24 * 60; minutes += 95)
				for (const zone of ['UTC', 'Europe/Kyiv', 'Europe/Berlin'])
					expect(toClock(fromClock(day, minutes, zone), zone)).toEqual({ day, minutes });
		expect(clockText(9 * 60 + 5)).toBe('09:05');
	});
});

describe('proof picture', () => {
	test('photo and map have the same size and do not overlap', () => {
		for (const [w, h] of [
			[4000, 3000],
			[3000, 4000],
			[1000, 1000],
			[2400, 600]
		]) {
			const { width, height, picture, map, foot } = proofBoxes(w, h);
			expect([map.w, map.h]).toEqual([picture.w, picture.h]);
			expect(picture.w / picture.h).toBeCloseTo(w / h, 1);
			const beside = map.x >= picture.x + picture.w && map.y === picture.y;
			const below = map.y >= picture.y + picture.h && map.x === picture.x;
			expect(beside !== below).toBe(true);
			expect(map.x + map.w).toBe(width);
			expect(map.y + map.h).toBe(foot.y);
			expect(foot.y + foot.h).toBe(height);
		}
	});
});

describe('place search', () => {
	const feature = (properties: object, coordinates: unknown = [37.84, 48.59]) => ({
		geometry: { coordinates },
		properties
	});

	test('names, regions and extents are read; doubles and nonsense are dropped', () => {
		const chasiv = {
			osm_type: 'R',
			osm_id: 1,
			name: 'Chasiv Yar',
			county: 'Bakhmut Raion',
			state: 'Donetsk Oblast',
			country: 'Ukraine',
			// West, north, east, south.
			extent: [37.78, 48.62, 37.91, 48.55]
		};
		const places = cleanPlaces({
			features: [
				feature(chasiv),
				feature({ ...chasiv, osm_id: 2 }),
				feature({ street: 'Main St', housenumber: '5', city: 'Pokrovsk', country: 'Ukraine' }),
				feature({ name: 'Nowhere' }, [500, 100]),
				feature({}),
				null
			]
		});
		expect(places).toEqual([
			{
				id: 'R1',
				name: 'Chasiv Yar',
				area: 'Bakhmut Raion, Donetsk Oblast, Ukraine',
				lat: 48.59,
				lng: 37.84,
				bounds: [37.78, 48.55, 37.91, 48.62]
			},
			expect.objectContaining({ name: 'Main St 5', area: 'Pokrovsk, Ukraine', bounds: null })
		]);
		expect(cleanPlaces('<html>')).toEqual([]);
	});
});
