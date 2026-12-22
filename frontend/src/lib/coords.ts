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
 * hemisphere letter before or after each part (`52°31′12″ N 13°24′18″ E`,
 * `N 52°31′12″ E 13°24′18″`).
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
	// Degrees/minutes/seconds, each part with a hemisphere letter before or after it.
	// The letters decide the axis, so `13°E 52°N` reads the same as `52°N 13°E`.
	const num = String.raw`(\d+(?:[.,]\d+)?)`;
	const dms = String.raw`${num}\s*[°d]?\s*(?:${num}\s*['′m]?\s*)?(?:${num}\s*["″s]?\s*)?`;
	const part = new RegExp(String.raw`([NSEW])\s*${dms}|${dms}([NSEW])`, 'gi');
	let lat: number | null = null;
	let lon: number | null = null;
	for (const match of raw.matchAll(part)) {
		const before = match[1] !== undefined;
		const [d, m, s] = before ? match.slice(2, 5) : match.slice(5, 8);
		const hemi = (before ? match[1] : match[8]).toUpperCase();
		const n = (t: string | undefined) => Number((t ?? '0').replace(',', '.'));
		let value = n(d) + n(m) / 60 + n(s) / 3600;
		if (hemi === 'S' || hemi === 'W') value = -value;
		if (hemi === 'N' || hemi === 'S') {
			if (lat !== null) return null;
			lat = value;
		} else {
			if (lon !== null) return null;
			lon = value;
		}
	}
	return lat !== null && lon !== null && valid(lat, lon) ? { lat, lon } : null;
}

/** Format one part of a coordinate as degrees, minutes, seconds and hemisphere. */
export function toDms(value: number, axis: 'lat' | 'lon'): string {
	const hemi = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
	// Round once, in tenths of a second, so 59.96″ carries over instead of showing 60.0″.
	const tenths = Math.round(Math.abs(value) * 36000);
	const deg = Math.floor(tenths / 36000);
	const min = Math.floor((tenths % 36000) / 600);
	const sec = ((tenths % 600) / 10).toFixed(1);
	return `${deg}° ${min}′ ${sec}″ ${hemi}`;
}

/** Degrees and decimal minutes, the way GPS units and nautical charts write it. */
export function toDdm(value: number, axis: 'lat' | 'lon'): string {
	const hemi = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
	const thousandths = Math.round(Math.abs(value) * 60_000);
	const deg = Math.floor(thousandths / 60_000);
	return `${deg}° ${((thousandths % 60_000) / 1000).toFixed(3)}′ ${hemi}`;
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

/** Letters of the four winds; the ones in between are put together from them. */
const WINDS: Record<string, Record<string, string>> = {
	de: { E: 'O' },
	uk: { N: 'Пн', E: 'Сх', S: 'Пд', W: 'Зх' }
};

/** 16-wind compass point for a bearing in the reader's language, e.g. `WSW`. */
export function compassPoint(deg: number, locale = 'en'): string {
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
	const letters = WINDS[locale] ?? {};
	return [...points[Math.round(deg / 22.5) % 16]].map((wind) => letters[wind] ?? wind).join('');
}
