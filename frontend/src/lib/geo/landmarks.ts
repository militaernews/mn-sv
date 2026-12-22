/** Finds what a photo shows, such as a water tower next to a church, on the whole visible map.
 *  Asks Overpass, which searches OpenStreetMap. Unit-tested in `tests/frontend/geoPanels.test.ts`. */
import { validPoint } from './coords.js';
import { distance, type LngLat } from './measure.js';

const christian = '["amenity"="place_of_worship"]["religion"="christian"]';

/** What can be looked for, as filters on OpenStreetMap's tags. */
export const LANDMARKS = {
	waterTower: ['nwr["man_made"="water_tower"]'],
	church: [`nwr${christian}`, 'way["building"~"^(church|cathedral|chapel)$"]'],
	mosque: ['nwr["amenity"="place_of_worship"]["religion"="muslim"]'],
	chimney: ['nwr["man_made"="chimney"]'],
	mast: ['nwr["man_made"~"^(mast|communications_tower)$"]', 'nwr["tower:type"="communication"]'],
	silo: ['nwr["man_made"~"^(silo|storage_tank)$"]'],
	windTurbine: ['nwr["generator:source"="wind"]'],
	substation: ['nwr["power"="substation"]'],
	station: ['nwr["railway"~"^(station|halt)$"]'],
	crossing: ['node["railway"="level_crossing"]'],
	bridge: [
		'way["man_made"="bridge"]',
		'way["bridge"="yes"]["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"]'
	],
	roundabout: ['way["junction"="roundabout"]'],
	fuel: ['nwr["amenity"="fuel"]'],
	school: ['nwr["amenity"="school"]'],
	hospital: ['nwr["amenity"="hospital"]'],
	stadium: ['nwr["leisure"="stadium"]'],
	monument: ['nwr["historic"~"^(monument|memorial|tank|aircraft)$"]'],
	quarry: ['nwr["landuse"="quarry"]'],
	airfield: ['nwr["aeroway"="aerodrome"]']
} satisfies Record<string, string[]>;
export type LandmarkId = keyof typeof LANDMARKS;
export const LANDMARK_IDS = Object.keys(LANDMARKS) as LandmarkId[];

/** How far apart two landmarks may be, in metres. */
export const NEAR = [100, 300, 500, 1000, 2000] as const;
/** More than this many cannot be told apart on the map. */
export const MOST_HITS = 200;
/** Kilometres from side to side; beyond that the service gives up. */
export const WIDEST = 400;

type Bounds = [west: number, south: number, east: number, north: number];

export const tooWide = ([west, south, east, north]: Bounds) =>
	distance([west, (south + north) / 2], [east, (south + north) / 2]) > WIDEST * 1000 ||
	distance([west, south], [west, north]) > WIDEST * 1000;

export function landmarkQuery(
	[west, south, east, north]: Bounds,
	id: LandmarkId,
	near?: { id: LandmarkId; metres: number }
): string {
	const box = [south, west, north, east].map((side) => side.toFixed(5)).join(',');
	const set = (name: string, of: LandmarkId) =>
		`(${LANDMARKS[of].map((part) => `${part};`).join('')})->.${name};`;
	const hits = near ? `nwr.a(around.b:${near.metres});` : '.a;';
	return `[out:json][timeout:25][bbox:${box}];${set('a', id)}${near ? set('b', near.id) : ''}${hits}out center tags ${MOST_HITS + 1};`;
}

export interface Landmark {
	id: string;
	at: LngLat;
	name: string;
	href: string;
}

export function readLandmarks(raw: unknown, lang: string): Landmark[] {
	const { elements: list, remark } = (raw ?? {}) as { elements?: unknown; remark?: unknown };
	// A query that ran out of time comes back as a success with an empty list and this note.
	if (!Array.isArray(list) || String(remark).includes('runtime error'))
		throw new Error('Not an answer from Overpass');
	return list.flatMap((element): Landmark[] => {
		const { lat, lon } = element?.center ?? element ?? {};
		if (!validPoint(lat, lon)) return [];
		const { tags = {}, type, id } = element;
		const name = tags[`name:${lang}`] ?? tags.name ?? tags['name:en'] ?? tags.description ?? '';
		return [
			{
				id: `${type}/${id}`,
				at: [lon, lat],
				name: String(name).slice(0, 120),
				href: `https://www.openstreetmap.org/${type}/${id}`
			}
		];
	});
}

/** Run by volunteers; when one is busy the next may still answer. Both allow any use, the second
 *  one for up to 1,000 queries a day. (`overpass-api.de` is not for commercial sites.) */
const SERVICES = [
	'https://overpass.private.coffee/api/interpreter',
	'https://overpass.openstreetmap.fr/api/interpreter'
];

export async function findLandmarks(query: string, lang: string, signal: AbortSignal) {
	let last: unknown;
	for (const service of SERVICES) {
		try {
			const response = await fetch(service, {
				method: 'POST',
				body: new URLSearchParams({ data: query }),
				signal: AbortSignal.any([signal, AbortSignal.timeout(28_000)])
			});
			if (!response.ok) throw new Error(`Overpass: ${response.status}`);
			return readLandmarks(await response.json(), lang);
		} catch (error) {
			if (signal.aborted) throw error;
			last = error;
		}
	}
	throw last;
}
