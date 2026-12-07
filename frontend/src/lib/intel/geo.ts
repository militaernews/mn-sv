/** Pure map helpers for the Intel page (equirectangular projection). */
import { WORLD, type CountryShape } from './world.js';
import { flagToCode, parseBias } from '#lib/newsmix/regions.js';

export const MAP_W = 1000;
export const MAP_H = 500;

/** Longitude/latitude to map coordinates (equirectangular, whole world). */
export function project(lon: number, lat: number): [number, number] {
	return [((lon + 180) / 360) * MAP_W, ((90 - lat) / 180) * MAP_H];
}

/** One closed SVG path for a polygon ring. */
export function ringPath(ring: [number, number][]): string {
	const parts = ring.map(([lon, lat], i) => {
		const [x, y] = project(lon, lat);
		return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
	});
	return `${parts.join('')}Z`;
}

/** All rings of a country as one SVG path string. */
export function countryPath(shape: CountryShape): string {
	return shape.rings.map(ringPath).join('');
}

/** Rough centre of a country: the mean of its ring points. */
export function countryCentroid(shape: CountryShape): [number, number] {
	let lon = 0;
	let lat = 0;
	let count = 0;
	for (const ring of shape.rings) {
		for (const [x, y] of ring) {
			lon += x;
			lat += y;
			count++;
		}
	}
	return count ? [lon / count, lat / count] : [0, 0];
}

/** Lowercase, accent-free, punctuation-free name for matching. */
export function normalizeName(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

/** Names the data uses that differ from the map's Natural Earth names. */
const ALIASES: Record<string, string> = {
	us: 'united states of america',
	usa: 'united states of america',
	'united states': 'united states of america',
	uk: 'united kingdom',
	'great britain': 'united kingdom',
	russia: 'russia',
	turkey: 'turkey',
	'czech republic': 'czechia',
	'ivory coast': 'cote d ivoire',
	'cape verde': 'cabo verde',
	macedonia: 'north macedonia',
	bosnia: 'bosnia and herzegovina',
	burma: 'myanmar',
	'dr congo': 'dem. rep. congo',
	'democratic republic of the congo': 'dem. rep. congo',
	'republic of the congo': 'congo',
	swaziland: 'eswatini',
	'east timor': 'timor leste',
	vatican: 'vatican',
	'palestinian territories': 'palestine'
};

let index: Map<string, CountryShape> | null = null;

/** Find the country shape for a region name from the data (tolerates flags and aliases). */
export function findCountry(region: string): CountryShape | null {
	const needle = normalizeName(region);
	if (!needle) return null;
	index ??= new Map(WORLD.map((shape) => [normalizeName(shape.name), shape]));
	const exact = index.get(needle) ?? index.get(ALIASES[needle] ?? '');
	if (exact) return exact;
	// Fall back to a prefix match in either direction ("United States" ↔ "United States of America").
	for (const [name, shape] of index) {
		if (name.startsWith(needle) || needle.startsWith(name)) return shape;
	}
	return null;
}

/** Bubble radius grows with the area, not the radius, of the source count. */
export function bubbleRadius(sources: number, max: number): number {
	return 4 + 16 * Math.sqrt(Math.max(sources, 0) / Math.max(max, 1));
}

/**
 * Find the country shape for a stored region value. Regions are flag emoji
 * (one or more), so the first flag becomes an ISO code and then an English
 * country name; free text falls back to matching the name itself.
 */
export function findCountryForRegion(region: string): CountryShape | null {
	const first = parseBias(region)[0] ?? region;
	const code = flagToCode(first) ?? (/^[A-Za-z]{2}$/.test(first) ? first.toUpperCase() : null);
	if (code) {
		try {
			const name = new Intl.DisplayNames(['en'], { type: 'region' }).of(code);
			const shape = name ? findCountry(name) : null;
			if (shape) return shape;
		} catch {
			// Unknown code: fall through to the text match.
		}
	}
	return findCountry(region);
}

/**
 * Opacity of a region on the heat map: the square root softens the scale, so a
 * big source count does not wash out everything smaller. 0 for no activity.
 */
export function heatLevel(sources: number, max: number): number {
	if (sources <= 0) return 0;
	return Math.min(1, Math.sqrt(sources / Math.max(max, 1)));
}
