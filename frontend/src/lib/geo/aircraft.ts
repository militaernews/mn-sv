/** Military aircraft that currently report their position. Shared by the server route, which
 *  asks adsb.lol, and the map. Unit-tested in `tests/frontend/geoTiles.test.ts`. */

import type { PointData } from './measure.js';

export interface Aircraft {
	/** The transponder's address, six hexadecimal digits. */
	hex: string;
	callsign: string;
	/** Registration painted on the aircraft. */
	registration: string;
	/** Type code such as `RC135` or `C17`. */
	type: string;
	lat: number;
	lng: number;
	/** Metres; null on the ground. */
	altitude: number | null;
	/** Kilometres per hour. */
	speed: number | null;
	/** Direction of flight in degrees. */
	track: number;
	/** Age of the position in seconds. */
	age: number;
}

const word = (value: unknown, most = 12) =>
	typeof value === 'string'
		? value
				.replace(/[^\w -]/g, '')
				.trim()
				.slice(0, most)
		: '';

/** What adsb.lol sends, reduced to what the map shows; anything without a place is dropped. */
export function cleanAircraft(raw: unknown): Aircraft[] {
	const list = (raw as { ac?: unknown })?.ac;
	if (!Array.isArray(list)) return [];
	return list.flatMap((entry): Aircraft[] => {
		const { lat, lon, hex } = entry ?? {};
		if (typeof lat !== 'number' || typeof lon !== 'number' || typeof hex !== 'string') return [];
		if (!/^~?[0-9a-f]{6}$/i.test(hex) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return [];
		const age = Number(entry.seen_pos) || 0;
		if (age > 300) return [];
		const feet = Number(entry.alt_baro);
		const knots = Number(entry.gs);
		return [
			{
				hex: hex.toLowerCase(),
				callsign: word(entry.flight),
				registration: word(entry.r),
				type: word(entry.t, 6),
				lat,
				lng: lon,
				altitude: Number.isFinite(feet) ? Math.round(feet * 0.3048) : null,
				speed: Number.isFinite(knots) ? Math.round(knots * 1.852) : null,
				track: Math.round(Number(entry.track) || 0),
				age: Math.round(age)
			}
		];
	});
}

export const aircraftData = (list: Aircraft[]): PointData<Aircraft & { label: string }> => ({
	type: 'FeatureCollection',
	features: list.map((plane) => ({
		type: 'Feature',
		geometry: { type: 'Point', coordinates: [plane.lng, plane.lat] },
		properties: {
			...plane,
			label: [plane.callsign || plane.registration, plane.type].filter(Boolean).join('\n')
		}
	}))
});
