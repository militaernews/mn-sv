import { describe, expect, test } from 'bun:test';
import {
	COLOURS,
	boardBounds,
	cleanBoard,
	cleanColour,
	cleanItem,
	fromDrawLink,
	fromOldPoints,
	moved,
	newBoard,
	newItem,
	readPlaces,
	rimOf,
	sizeOf,
	thin,
	toGeoJson,
	withOldLegend
} from '../../frontend/src/lib/geo/board.ts';
import { distance, type LngLat } from '../../frontend/src/lib/geo/measure.ts';

const BAKHMUT: LngLat = [38.0, 48.59];

describe('stored maps', () => {
	test('come back as they were', () => {
		const board = newBoard(
			[
				newItem('point', [BAKHMUT], { name: 'Bakhmut', note: 'East', symbol: 'flame', done: true }),
				newItem('circle', [BAKHMUT], { radius: 84_000, dashed: true, label: [12, -40] }),
				newItem('arrow', [BAKHMUT, [37.5, 48.6]], { colour: '#1f6ae8', hidden: true })
			],
			{ title: 'Situation', subtitle: '22 December', legend: { 'point flame #ffcc00': 'Fires' } }
		);
		expect(cleanBoard(JSON.parse(JSON.stringify(board)))).toEqual(board);
	});

	test('damaged entries are dropped, the rest is kept', () => {
		const board = cleanBoard({
			title: 5,
			items: [
				null,
				{ kind: 'blob', points: [[1, 2]] },
				{ kind: 'line', points: [[1, 2]] },
				{ kind: 'point', points: [[1, 95]] },
				{ kind: 'point', points: [['x', 2]] },
				{
					kind: 'circle',
					points: [[1, 2]],
					radius: -5,
					colour: 'url(#x)',
					symbol: 'dragon',
					id: '<b>'
				}
			]
		})!;
		expect(board.title).toBe('');
		expect(board.items).toHaveLength(1);
		expect(board.items[0]).toMatchObject({ radius: 1, colour: COLOURS[0], symbol: 'ring' });
		expect(board.items[0].id).toMatch(/^\w+$/);
		expect(cleanBoard(null)).toBeNull();
		expect(cleanBoard({ items: 'no' })).toBeNull();
	});

	test('two items never share an id', () => {
		const twin = { kind: 'point', points: [BAKHMUT], id: 'same' };
		const ids = cleanBoard({ items: [twin, twin, twin] })!.items.map((item) => item.id);
		expect(new Set(ids).size).toBe(3);
		expect(ids[0]).toBe('same');
	});

	test('colours: hex, short hex, names, nonsense', () => {
		expect(cleanColour('#2EC5FF')).toBe('#2ec5ff');
		expect(cleanColour('#f80')).toBe('#ff8800');
		expect(cleanColour('Red')).toBe(COLOURS[2]);
		expect(cleanColour('red;background:url(x)')).toBe(COLOURS[0]);
	});

	test('long lines are thinned but keep their ends and their bends', () => {
		const wave: LngLat[] = Array.from({ length: 5000 }, (_, i) => [i / 1000, Math.sin(i / 300)]);
		const line = cleanItem({ kind: 'line', points: wave })!;
		expect(line.points.length).toBeLessThanOrEqual(1500);
		expect(line.points[0]).toEqual(wave[0]);
		expect(line.points.at(-1)).toEqual(wave.at(-1)!);
		const corner: LngLat[] = [
			[0, 0],
			[1, 0],
			[2, 0],
			[2, 1],
			[2, 2]
		];
		expect(thin(corner, 3)).toEqual([
			[0, 0],
			[2, 0],
			[2, 2]
		]);
	});
});

describe('points of the old tool', () => {
	test('keep text, colour and check mark', () => {
		const board = fromOldPoints([
			{
				id: 1,
				x: 0,
				y: 0,
				lat: 48.5,
				lng: 38,
				text: 'Depot',
				colorIndex: 3,
				markerMode: 'leaflet'
			},
			{ id: 2, x: 60, y: 40, headline: 'North', text: 'Attack', colorIndex: 9, isChecked: true },
			{ id: 3, x: 0, y: 0, text: 'nowhere' }
		])!;
		expect(board.items).toHaveLength(2);
		expect(board.items[0]).toMatchObject({ name: 'Depot', note: '', colour: COLOURS[6] });
		expect(board.items[0].points).toEqual([[38, 48.5]]);
		expect(board.items[1]).toMatchObject({ name: 'North', note: 'Attack', done: true });
		// Further right and further up on the screen is further east and north on the map.
		expect(board.items[1].points[0][0]).toBeGreaterThan(37.9248);
		expect(board.items[1].points[0][1]).toBeGreaterThan(48.8827);
		expect(fromOldPoints([])).toBeNull();
	});
});

describe('links from the assistant', () => {
	const link = (data: unknown) => Buffer.from(JSON.stringify(data)).toString('base64url');

	test('the old legend moves to the looks that use its colours', () => {
		const old = [
			{ lat: 48, lng: 37, markerMode: 'leaflet', headline: 'A', colorIndex: 4 },
			{
				lat: 48,
				lng: 38,
				markerMode: 'leaflet',
				headline: 'B',
				colorIndex: 4,
				useDottedBorder: true
			},
			{ lat: 48, lng: 39, markerMode: 'leaflet', headline: 'C', colorIndex: 0 }
		];
		const board = withOldLegend(fromOldPoints(old)!, { 4: 'Hit', 2: 'Not used', 0: ' ' });
		expect(board.legend).toEqual({
			'point ring #27c46b': 'Hit',
			'point ring #27c46b dashed': 'Hit'
		});
		expect(withOldLegend(board, null)).toBe(board);
	});

	test('all four shapes, with latitude first', () => {
		const opened = fromDrawLink(
			link({
				center: { lat: 48.1, lng: 37.8 },
				zoom: 8,
				shapes: [
					{ type: 'marker', lat: 48.1, lng: 37.8, label: 'Front – Süd' },
					{ type: 'circle', lat: 48.2, lng: 37.9, radius: 5000, color: '#ff0000' },
					{
						type: 'polyline',
						points: [
							[48, 37.6],
							[48.2, 37.9]
						]
					},
					{
						type: 'polygon',
						points: [
							[48, 37],
							[48, 38],
							[49, 38]
						]
					},
					{ type: 'spiral' }
				]
			})
		)!;
		const [west, south, east, north] = opened.view!;
		expect((west + east) / 2).toBeCloseTo(37.8, 6);
		// A thousand pixels of a map with 256 pixels per tile.
		expect(east - west).toBeCloseTo((1000 * 360) / (256 * 2 ** 8), 6);
		expect(south).toBeLessThan(48);
		expect(north).toBeGreaterThan(48.2);
		expect(opened.board.items.map((item) => item.kind)).toEqual([
			'point',
			'circle',
			'line',
			'area'
		]);
		expect(opened.board.items[0]).toMatchObject({ name: 'Front – Süd', points: [[37.8, 48.1]] });
		expect(opened.board.items[1]).toMatchObject({ radius: 5000, colour: '#ff0000' });
		expect(opened.board.items[2].points[1]).toEqual([37.9, 48.2]);
	});

	test('nonsense opens nothing', () => {
		expect(fromDrawLink('%%%')).toBeNull();
		expect(fromDrawLink(link({ shapes: [] }))).toBeNull();
		expect(fromDrawLink(link(null))).toBeNull();
	});
});

describe('files and pasted text', () => {
	test('GeoJSON there and back', () => {
		const board = newBoard(
			[
				newItem('point', [BAKHMUT], { name: 'A', symbol: 'tank', colour: '#e0342c' }),
				newItem('circle', [BAKHMUT], { radius: 40_000, name: 'Range', size: false }),
				newItem('arrow', [BAKHMUT, [37.5, 48.6]], { dashed: true }),
				newItem('area', [BAKHMUT, [37.5, 48.6], [37.6, 48.9]], { note: 'Fighting', size: false })
			],
			{ title: 'Test' }
		);
		const back = readPlaces(JSON.stringify(toGeoJson(board)))!;
		expect(back.title).toBe('Test');
		expect(back.items.map(({ id, ...item }) => item)).toEqual(
			board.items.map(({ id, ...item }) => ({
				...item,
				symbol: item.kind === 'point' ? item.symbol : 'dot'
			}))
		);
	});

	test('GeoJSON from other tools', () => {
		const board = readPlaces(
			JSON.stringify({
				type: 'Feature',
				properties: { title: 'Depot', 'marker-color': '#f00' },
				geometry: { type: 'MultiPoint', coordinates: [BAKHMUT, [30, 50]] }
			})
		)!;
		expect(board.items).toHaveLength(2);
		expect(board.items[0]).toMatchObject({ name: 'Depot', colour: '#ff0000', symbol: 'dot' });
	});

	test('KML from Google Earth', () => {
		const board = readPlaces(`<?xml version="1.0"?><kml><Document>
			<Placemark id="a"><name>Base &amp; depot</name><description><![CDATA[<b>Seen</b> 2026]]></description>
			<Point><coordinates>38.0,48.59,0</coordinates></Point></Placemark>
			<Placemark><name>Field</name><Polygon><outerBoundaryIs><LinearRing><coordinates>
			30,50,0 31,50,0 31,51,0 30,50,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
			</Document></kml>`)!;
		expect(board.items).toHaveLength(2);
		expect(board.items[0]).toMatchObject({
			name: 'Base & depot',
			note: 'Seen 2026',
			points: [BAKHMUT]
		});
		expect(board.items[1].kind).toBe('area');
		expect(board.items[1].points).toHaveLength(3);
	});

	test('a list with one place per line', () => {
		const board = readPlaces(`Name;Position
			Bakhmut; 48.5900, 38.0000
			48.8827 37.9248 - Kramatorsk road
			Tower\t37U DQ 12345 67890
			Google https://www.google.com/maps/@50.45,30.52,12z
			on 12.05.2026 nothing happened`)!;
		expect(board.items.map((item) => item.name)).toEqual([
			'Bakhmut',
			'Kramatorsk road',
			'Tower',
			'Google'
		]);
		expect(board.items[0].points[0]).toEqual(BAKHMUT);
		expect(board.items[3].points[0]).toEqual([30.52, 50.45]);
	});

	test('text without places is no map', () => {
		for (const source of ['', 'Hello', '{"a":1}', '{broken', '[]', 'version 1.25 3.75.1'])
			expect(readPlaces(source)).toBeNull();
	});
});

describe('asking an item', () => {
	test('size, bounds, moving, radius handle', () => {
		const circle = newItem('circle', [BAKHMUT], { radius: 10_000 });
		expect(sizeOf(circle)).toBe(10_000);
		expect(distance(BAKHMUT, rimOf(circle))).toBeCloseTo(10_000, 0);
		const [west, south, east, north] = boardBounds([circle, newItem('point', [[39, 48]])])!;
		expect(west).toBeLessThan(38);
		expect(south).toBe(48);
		expect(east).toBe(39);
		expect(north).toBeGreaterThan(48.67);
		expect(boardBounds([{ ...circle, hidden: true }])).toBeNull();
		expect(moved(circle, 1, -1).points).toEqual([[39, 47.59]]);
	});
});
