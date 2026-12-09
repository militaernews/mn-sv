/** Map helpers behind the Intel page. */
import { describe, expect, test } from 'bun:test';
import {
	MAP_H,
	MAP_W,
	bubbleRadius,
	countryCentroid,
	findCountry,
	findCountryForRegion,
	heatLevel,
	normalizeName,
	project,
	ringPath
} from '#lib/intel/geo.js';

describe('project', () => {
	test('maps the whole world onto the view box', () => {
		expect(project(-180, 90)).toEqual([0, 0]);
		expect(project(180, -90)).toEqual([MAP_W, MAP_H]);
		expect(project(0, 0)).toEqual([MAP_W / 2, MAP_H / 2]);
	});

	test('is linear in both axes', () => {
		const [x1, y1] = project(-90, 45);
		const [x2, y2] = project(-45, 0);
		expect(x2 - x1).toBeCloseTo(MAP_W / 8, 6);
		expect(y2 - y1).toBeCloseTo(MAP_H / 4, 6);
	});
});

describe('ringPath', () => {
	test('draws a closed path from the points', () => {
		const path = ringPath([
			[-180, 90],
			[180, 90],
			[0, 0]
		]);
		expect(path.startsWith('M0.0 0.0L')).toBe(true);
		expect(path.endsWith('Z')).toBe(true);
		expect(path.match(/L/g)).toHaveLength(2);
	});
});

describe('normalizeName', () => {
	test('drops case, accents, flags and punctuation', () => {
		expect(normalizeName('🇩🇪 Germany')).toBe('germany');
		expect(normalizeName('Côte d\u2019Ivoire')).toBe('cote d ivoire');
		expect(normalizeName('  United-States ')).toBe('united states');
	});
});

describe('findCountry', () => {
	test('finds countries by their map name', () => {
		expect(findCountry('Germany')?.name).toBe('Germany');
		expect(findCountry('france')?.name).toBe('France');
	});

	test('tolerates flags and common aliases', () => {
		expect(findCountry('🇩🇪 Germany')?.name).toBe('Germany');
		expect(findCountry('United States')?.name).toBe('United States of America');
		expect(findCountry('USA')?.name).toBe('United States of America');
		expect(findCountry('UK')?.name).toBe('United Kingdom');
		expect(findCountry('Czech Republic')?.name).toBe('Czechia');
	});

	test('returns null for empty or unknown names', () => {
		expect(findCountry('')).toBeNull();
		expect(findCountry('Atlantis')).toBeNull();
	});
});

describe('countryCentroid', () => {
	test('lands inside the country', () => {
		const germany = findCountry('Germany');
		expect(germany).not.toBeNull();
		const [lon, lat] = countryCentroid(germany!);
		expect(lon).toBeGreaterThan(5);
		expect(lon).toBeLessThan(16);
		expect(lat).toBeGreaterThan(47);
		expect(lat).toBeLessThan(56);
	});

	test('ignores far-away parts of a country', () => {
		const [usLon, usLat] = countryCentroid(findCountry('United States of America')!);
		expect(usLon).toBeGreaterThan(-125);
		expect(usLon).toBeLessThan(-66);
		expect(usLat).toBeGreaterThan(25);
		expect(usLat).toBeLessThan(49);
		const [frLon, frLat] = countryCentroid(findCountry('France')!);
		expect(frLon).toBeGreaterThan(-5);
		expect(frLon).toBeLessThan(8);
		expect(frLat).toBeGreaterThan(42);
		expect(frLat).toBeLessThan(51);
	});
});

describe('bubbleRadius', () => {
	test('grows with the source count and stays bounded', () => {
		const max = 100;
		expect(bubbleRadius(100, max)).toBeGreaterThan(bubbleRadius(25, max));
		expect(bubbleRadius(25, max)).toBeGreaterThan(bubbleRadius(1, max));
		expect(bubbleRadius(100, max)).toBeCloseTo(20, 6);
		// Degenerate input does not produce NaN or Infinity.
		expect(Number.isFinite(bubbleRadius(0, 0))).toBe(true);
		expect(Number.isFinite(bubbleRadius(5, 0))).toBe(true);
	});
});

describe('findCountryForRegion', () => {
	test('maps stored flag regions to the map', () => {
		expect(findCountryForRegion('🇺🇦')?.name).toBe('Ukraine');
		expect(findCountryForRegion('🇩🇪')?.name).toBe('Germany');
		expect(findCountryForRegion('🇺🇸')?.name).toBe('United States of America');
		// Multi-country values use the first flag.
		expect(findCountryForRegion('🇸🇩🇷🇺')?.name).toBe('Sudan');
	});

	test('maps canonical ISO codes too', () => {
		expect(findCountryForRegion('UA')?.name).toBe('Ukraine');
		expect(findCountryForRegion('DE')?.name).toBe('Germany');
		expect(findCountryForRegion('UA RU')?.name).toBe('Ukraine');
	});

	test('falls back to plain names and rejects unknown values', () => {
		expect(findCountryForRegion('France')?.name).toBe('France');
		expect(findCountryForRegion('')).toBeNull();
		expect(findCountryForRegion('Atlantis')).toBeNull();
	});
});

describe('heatLevel', () => {
	test('is zero without activity and grows sublinearly', () => {
		expect(heatLevel(0, 100)).toBe(0);
		expect(heatLevel(25, 100)).toBeCloseTo(0.5, 6);
		expect(heatLevel(100, 100)).toBe(1);
		expect(heatLevel(50, 100)).toBeLessThan(1);
		expect(heatLevel(1, 0)).toBe(1);
	});
});
