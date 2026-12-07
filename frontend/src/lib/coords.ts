/** Coordinate parsing and geodesy for the converters page (pure, testable). */

export interface LatLon {
	lat: number;
	lon: number;
}

const valid = (lat: number, lon: number) => Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
const rad = (deg: number) => (deg * Math.PI) / 180;
const EARTH_KM = 6371.0088;

/**
 * Parse a coordinate pair. Accepts decimal degrees (`52.52, 13.405`,
 * `52.52 13.405`, comma decimals) and degrees/minutes/seconds with a
 * hemisphere letter on each part (`52°31′12″ N 13°24′18″ E`).
 * Returns null for empty, unreadable or out-of-range input.
 */
export function parseLatLon(text: string): LatLon | null {
	const raw = text.trim();
	if (!raw) return null;
	// Decimal pair, with an optional comma as decimal separator.
	if (!/[NSEWnsew]/.test(raw)) {
		const pair = raw.match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)/);
		if (!pair) return null;
		const lat = Number(pair[1].replace(',', '.'));
		const lon = Number(pair[2].replace(',', '.'));
		return valid(lat, lon) ? { lat, lon } : null;
	}
	// Degrees/minutes/seconds, each part optionally followed by a hemisphere.
	const part =
		/(\d+(?:[.,]\d+)?)\s*[°d]?\s*(?:(\d+(?:[.,]\d+)?)\s*['′m]?\s*)?(?:(\d+(?:[.,]\d+)?)\s*["″s]?\s*)?([NSEWnsew])/g;
	const found: number[] = [];
	let match: RegExpExecArray | null;
	while ((match = part.exec(raw)) && found.length < 2) {
		const deg = Number(match[1].replace(',', '.'));
		const min = Number((match[2] ?? '0').replace(',', '.'));
		const sec = Number((match[3] ?? '0').replace(',', '.'));
		let value = deg + min / 60 + sec / 3600;
		if (/[SW]/i.test(match[4])) value = -value;
		found.push(value);
	}
	return found.length === 2 && valid(found[0], found[1]) ? { lat: found[0], lon: found[1] } : null;
}

/** Format one part of a coordinate as degrees, minutes, seconds and hemisphere. */
export function toDms(value: number, axis: 'lat' | 'lon'): string {
	const hemi = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
	const abs = Math.abs(value);
	const deg = Math.floor(abs);
	const minFloat = (abs - deg) * 60;
	const min = Math.floor(minFloat);
	const sec = ((minFloat - min) * 60).toFixed(1);
	return `${deg}° ${min}′ ${sec}″ ${hemi}`;
}

/** Great-circle distance in kilometres (haversine on the mean Earth radius). */
export function distanceKm(a: LatLon, b: LatLon): number {
	const dLat = rad(b.lat - a.lat);
	const dLon = rad(b.lon - a.lon);
	const h =
		Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
	return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial compass bearing from a to b, in degrees clockwise from north (0–360). */
export function bearingDeg(a: LatLon, b: LatLon): number {
	const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
	const x =
		Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
		Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
	return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** 16-wind compass point for a bearing, e.g. `WSW`. */
export function compassPoint(deg: number): string {
	const points = [
		'N',
		'NNE',
		'NE',
		'ENE',
		'E',
		'ESE',
		'SE',
		'SSE',
		'S',
		'SSW',
		'SW',
		'WSW',
		'W',
		'WNW',
		'NW',
		'NNW'
	];
	return points[Math.round(deg / 22.5) % 16];
}
