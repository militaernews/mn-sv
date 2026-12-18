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

/** Signed area and area centroid of one ring (shoelace formula, in degrees). */
function ringCentroid(ring: [number, number][]): { area: number; x: number; y: number } {
	let area = 0;
	let x = 0;
	let y = 0;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [x0, y0] = ring[j];
		const [x1, y1] = ring[i];
		const cross = x0 * y1 - x1 * y0;
		area += cross;
		x += (x0 + x1) * cross;
		y += (y0 + y1) * cross;
	}
	area /= 2;
	return area ? { area, x: x / (6 * area), y: y / (6 * area) } : { area: 0, x: 0, y: 0 };
}

/** Centre of a country's largest part, so overseas territories and islands (Alaska,
 * French Guiana) do not pull it out to sea. */
export function countryCentroid(shape: CountryShape): [number, number] {
	let best: { area: number; x: number; y: number } | null = null;
	for (const ring of shape.rings) {
		if (ring.length < 3) continue;
		const centre = ringCentroid(ring);
		if (!best || Math.abs(centre.area) > Math.abs(best.area)) best = centre;
	}
	if (best && best.area) return [best.x, best.y];
	// Degenerate shapes: fall back to the mean of the points.
	const points = shape.rings.flat();
	if (!points.length) return [0, 0];
	const sum = points.reduce((acc, [x, y]) => [acc[0] + x, acc[1] + y], [0, 0]);
	return [sum[0] / points.length, sum[1] / points.length];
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

/** English region names, built once: the constructor is not cheap and every map row asks. */
let regionNames: Intl.DisplayNames | null | undefined;
function englishRegionName(code: string): string | undefined {
	if (regionNames === undefined) {
		try {
			regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
		} catch {
			regionNames = null;
		}
	}
	return regionNames?.of(code);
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
			const name = englishRegionName(code);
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
