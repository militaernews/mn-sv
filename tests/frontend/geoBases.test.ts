import { describe, expect, test } from 'bun:test';
import type { StyleSpecification } from 'maplibre-gl';
import {
	BASES,
	NO_EXTRAS,
	buildStyle,
	creditFor,
	dayPicture,
	nameIn
} from '../../frontend/src/lib/geo/bases.ts';

const label = ['case', ['has', 'name:nonlatin'], ['get', 'name:latin'], ['get', 'name_en']];
const published = {
	version: 8,
	sprite: 'https://example.org/sprite',
	sources: {
		openmaptiles: { type: 'vector', url: 'https://example.org/planet' },
		ne2_shaded: { type: 'raster', tiles: [] }
	},
	layers: [
		{ id: 'background', type: 'background', paint: { 'background-color': '#000' } },
		{ id: 'water', type: 'fill', source: 'openmaptiles', paint: { 'fill-color': '#111' } },
		{ id: 'road_motorway', type: 'line', source: 'openmaptiles', paint: {} },
		{ id: 'building-3d', type: 'fill-extrusion', source: 'openmaptiles', paint: {} },
		{ id: 'boundary_country_z5-', type: 'line', source: 'openmaptiles', paint: {} },
		{ id: 'boundary_2', type: 'line', source: 'openmaptiles', paint: {} },
		{ id: 'poi_r1', type: 'symbol', source: 'openmaptiles', layout: { 'text-field': label } },
		{ id: 'label_city', type: 'symbol', source: 'openmaptiles', layout: { 'text-field': label } },
		{
			id: 'highway-shield',
			type: 'symbol',
			source: 'openmaptiles',
			layout: { 'text-field': ['get', 'ref'] }
		}
	]
} as unknown as StyleSpecification;

const all = {
	three: true,
	day: '2026-12-21',
	heat: { type: 'FeatureCollection' as const, features: [] },
	aircraft: { type: 'FeatureCollection' as const, features: [] },
	sea: true
};

describe('base maps', () => {
	test('every layer finds its source and no id appears twice', () => {
		for (const base of BASES)
			for (const extras of [NO_EXTRAS, all]) {
				const style = buildStyle(base, base === 'topo' ? null : published, 'de', extras);
				const ids = style.layers.map(({ id }) => id);
				expect(new Set(ids).size).toBe(ids.length);
				for (const layer of style.layers)
					if ('source' in layer)
						expect(Object.keys(style.sources)).toContain(layer.source as string);
				expect(Boolean(style.terrain)).toBe(extras.three);
				// Without a value MapLibre would refuse the whole style.
				expect(JSON.stringify(style)).not.toContain('null');
			}
	});

	test('names appear in the language of the page', () => {
		const style = buildStyle('streets', published, 'uk');
		const city = style.layers.find(({ id }) => id === 'label_city');
		expect(city?.layout).toEqual({ 'text-field': nameIn('uk') });
		// Road numbers are not names.
		const shield = style.layers.find(({ id }) => id === 'highway-shield');
		expect(shield?.layout).toEqual({ 'text-field': ['get', 'ref'] } as never);
	});

	test('pictures lie below names, the names stay on the satellite map', () => {
		const order = buildStyle('satellite', published, 'en', all).layers.map(({ id }) => id);
		expect(order.indexOf('ground')).toBeLessThan(order.indexOf('day'));
		expect(order.indexOf('day')).toBeLessThan(order.indexOf('boundary_2'));
		expect(order.indexOf('day')).toBeLessThan(order.indexOf('label_city'));
		expect(order).not.toContain('water');
		expect(order).not.toContain('poi_r1');
	});

	test('claimed borders are dropped and disputed ones dashed on the dark map', () => {
		const style = buildStyle('dark', published, 'en');
		const borders = style.layers.filter(({ id }) => id.startsWith('boundary_country'));
		expect(borders).toHaveLength(2);
		expect(JSON.stringify(borders)).toContain('claimed_by');
		expect((borders[1].paint as Record<string, unknown>)['line-dasharray']).toBeTruthy();
	});

	test('exports load finer pictures', () => {
		const size = (sharp: boolean) =>
			(
				buildStyle('satellite', published, 'en', NO_EXTRAS, sharp).sources.ground as {
					tileSize: number;
				}
			).tileSize;
		expect(size(true)).toBe(size(false) / 2);
	});

	test('everything on the map is credited', () => {
		expect(creditFor('satellite', NO_EXTRAS)).toContain('Esri');
		expect(creditFor('dark', all)).toMatch(/OpenStreetMap.*NASA.*adsb\.lol.*OpenSeaMap/);
		expect(dayPicture('2026-12-21')).toContain('/2026-12-21/');
	});
});
