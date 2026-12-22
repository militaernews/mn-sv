/** Place search with Photon, a free service on OpenStreetMap data. The answer's shape is
 *  tested in `tests/frontend/geoPanels.test.ts`. */
import { validPoint, type LatLng } from './coords.js';

export interface Place extends LatLng {
	id: string;
	name: string;
	/** Where it is, such as "Donetsk Oblast, Ukraine". */
	area: string;
	/** West, south, east, north of larger places. */
	bounds: [number, number, number, number] | null;
}

const SERVICE = 'https://photon.komoot.io';
/** Photon only knows a few languages; the others get the local names. */
const languageOf = (lang: string) => (lang === 'de' || lang === 'en' ? lang : 'default');

export function cleanPlaces(raw: unknown): Place[] {
	const list = (raw as { features?: unknown })?.features;
	if (!Array.isArray(list)) return [];
	const seen = new Set<string>();
	return list.flatMap((feature): Place[] => {
		const { geometry, properties: p } = feature ?? {};
		const [lng, lat] = geometry?.coordinates ?? [];
		if (!validPoint(lat, lng)) return [];
		const street = [p?.street, p?.housenumber].filter(Boolean).join(' ');
		const name = String(p?.name || street || p?.city || '').trim();
		if (!name) return [];
		const area = [p?.name && street, p?.city, p?.county, p?.state, p?.country]
			.filter((part, i, all) => part && part !== name && all.indexOf(part) === i)
			.slice(-3)
			.join(', ');
		const key = `${name}|${area}`;
		if (seen.has(key)) return [];
		seen.add(key);
		const extent = p?.extent;
		const bounds =
			Array.isArray(extent) && extent.length === 4 && extent.every((n) => Number.isFinite(n))
				? ([extent[0], extent[3], extent[2], extent[1]] as [number, number, number, number])
				: null;
		return [{ id: `${p?.osm_type ?? ''}${p?.osm_id ?? key}`, name, area, lat, lng, bounds }];
	});
}

export async function findPlaces(
	text: string,
	lang: string,
	near: LatLng & { zoom: number },
	signal?: AbortSignal
): Promise<Place[]> {
	const query = new URLSearchParams({
		q: text,
		limit: '8',
		lang: languageOf(lang),
		lat: near.lat.toFixed(3),
		lon: near.lng.toFixed(3),
		zoom: String(Math.max(3, Math.min(14, Math.round(near.zoom)))),
		location_bias_scale: '0.4'
	});
	const response = await fetch(`${SERVICE}/api/?${query}`, { signal });
	if (!response.ok) throw new Error(`Place search: ${response.status}`);
	return cleanPlaces(await response.json());
}

/** What is at a place: the nearest address or settlement. */
export async function placeAt({ lat, lng }: LatLng, lang: string): Promise<Place | null> {
	const query = new URLSearchParams({ lat: String(lat), lon: String(lng), lang: languageOf(lang) });
	const response = await fetch(`${SERVICE}/reverse?${query}`);
	if (!response.ok) throw new Error(`Place search: ${response.status}`);
	return cleanPlaces(await response.json())[0] ?? null;
}
