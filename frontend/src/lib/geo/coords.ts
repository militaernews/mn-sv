/**
 * Coordinates as people write them: decimal, degrees with minutes and seconds, the military
 * grid (MGRS) and links to other maps. Unit-tested in `tests/frontend/geoCoords.test.ts`.
 */
export interface LatLng {
	lat: number;
	lng: number;
}

export type CoordFormat = 'decimal' | 'dms' | 'mgrs';
export const COORD_FORMATS: CoordFormat[] = ['decimal', 'dms', 'mgrs'];

const RAD = Math.PI / 180;

export const validPoint = (lat: number, lng: number) =>
	Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** Longitudes beyond the date line come back to -180…180. */
export const wrapLng = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;

/* ---------- Military grid (MGRS on WGS 84) ---------- */

const A = 6378137;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);
const K0 = 0.9996;
const BANDS = 'CDEFGHJKLMNPQRSTUVWX';
const COLUMNS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'];
const ROWS = ['ABCDEFGHJKLMNPQRSTUV', 'FGHJKLMNPQRSTUVABCDE'];

/** The UTM zone, with the exceptions for Norway and Svalbard. */
function zoneOf(lat: number, lng: number): number {
	if (lat >= 56 && lat < 64 && lng >= 3 && lng < 12) return 32;
	if (lat >= 72 && lng >= 0 && lng < 42) return lng < 9 ? 31 : lng < 21 ? 33 : lng < 33 ? 35 : 37;
	return Math.min(60, Math.floor((wrapLng(lng) + 180) / 6) + 1);
}

const meridianOf = (zone: number) => (zone - 1) * 6 - 180 + 3;

/** Length of the meridian from the equator to a latitude. */
const arc = (phi: number) =>
	A *
	((1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256) * phi -
		((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * phi) +
		((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * phi) -
		((35 * E2 ** 3) / 3072) * Math.sin(6 * phi));

export function toUtm(lat: number, lng: number) {
	const zone = zoneOf(lat, lng);
	const phi = lat * RAD;
	const n = A / Math.sqrt(1 - E2 * Math.sin(phi) ** 2);
	const t = Math.tan(phi) ** 2;
	const c = EP2 * Math.cos(phi) ** 2;
	const a = Math.cos(phi) * wrapLng(lng - meridianOf(zone)) * RAD;
	const easting =
		K0 *
			n *
			(a +
				((1 - t + c) * a ** 3) / 6 +
				((5 - 18 * t + t ** 2 + 72 * c - 58 * EP2) * a ** 5) / 120) +
		500_000;
	const northing =
		K0 *
		(arc(phi) +
			n *
				Math.tan(phi) *
				(a ** 2 / 2 +
					((5 - t + 9 * c + 4 * c ** 2) * a ** 4) / 24 +
					((61 - 58 * t + t ** 2 + 600 * c - 330 * EP2) * a ** 6) / 720));
	return { zone, easting, northing: lat < 0 ? northing + 10_000_000 : northing };
}

export function fromUtm(zone: number, south: boolean, easting: number, northing: number): LatLng {
	const x = easting - 500_000;
	const y = south ? northing - 10_000_000 : northing;
	const mu = y / K0 / (A * (1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256));
	const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
	const phi =
		mu +
		((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
		((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
		((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
		((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
	const sin = Math.sin(phi);
	const c = EP2 * Math.cos(phi) ** 2;
	const t = Math.tan(phi) ** 2;
	const n = A / Math.sqrt(1 - E2 * sin ** 2);
	const r = (A * (1 - E2)) / (1 - E2 * sin ** 2) ** 1.5;
	const d = x / (n * K0);
	const lat =
		phi -
		((n * Math.tan(phi)) / r) *
			(d ** 2 / 2 -
				((5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * EP2) * d ** 4) / 24 +
				((61 + 90 * t + 298 * c + 45 * t ** 2 - 252 * EP2 - 3 * c ** 2) * d ** 6) / 720);
	const lng =
		(d -
			((1 + 2 * t + c) * d ** 3) / 6 +
			((5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * EP2 + 24 * t ** 2) * d ** 5) / 120) /
		Math.cos(phi);
	return { lat: lat / RAD, lng: wrapLng(meridianOf(zone) + lng / RAD) };
}

/** `37U DQ 12345 67890`; five digits are one metre, four are ten. Empty near the poles. */
export function toMgrs(lat: number, lng: number, digits = 5): string {
	if (lat < -80 || lat > 84) return '';
	const { zone, easting, northing } = toUtm(lat, lng);
	const band = BANDS[Math.min(19, Math.floor((lat + 80) / 8))];
	const column = COLUMNS[(zone - 1) % 3][Math.floor(easting / 100_000) - 1];
	const row = ROWS[(zone - 1) % 2][Math.floor(northing / 100_000) % 20];
	// Half a centimetre more, so that rounding never lands in the square next door.
	const cut = (value: number) =>
		String(Math.floor(((value + 0.005) % 100_000) / 10 ** (5 - digits))).padStart(digits, '0');
	return `${zone}${band} ${column}${row} ${cut(easting)} ${cut(northing)}`;
}

export function fromMgrs(text: string): LatLng | null {
	const match = /^(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])(\d*)$/.exec(
		text.toUpperCase().replace(/[\s,;-]+/g, '')
	);
	if (!match || match[5].length % 2 || match[5].length > 10) return null;
	const zone = Number(match[1]);
	const band = BANDS.indexOf(match[2]);
	const column = COLUMNS[(zone - 1) % 3]?.indexOf(match[3]) ?? -1;
	const row = ROWS[(zone - 1) % 2].indexOf(match[4]);
	if (zone < 1 || zone > 60 || band < 0 || column < 0 || row < 0) return null;
	const half = match[5].length / 2;
	// The middle of the named square, so short references do not lean to its corner.
	const size = 10 ** (5 - half);
	const within = (digits: string) => (Number(digits) || 0) * size + (half < 5 ? size / 2 : 0);
	const easting = (column + 1) * 100_000 + within(match[5].slice(0, half));
	const south = band < 10;
	// The row letters repeat every 2,000 km; the band says which repetition is meant.
	const start = toUtm(band * 8 - 80, meridianOf(zone)).northing;
	let northing = row * 100_000 + within(match[5].slice(half));
	while (northing < start - 100_000) northing += 2_000_000;
	const point = fromUtm(zone, south, easting, northing);
	return validPoint(point.lat, point.lng) ? point : null;
}

/* ---------- Writing ---------- */

function dms(value: number, letters: string): string {
	let seconds = Math.round(Math.abs(value) * 36000);
	const degrees = Math.floor(seconds / 36000);
	seconds -= degrees * 36000;
	const minutes = Math.floor(seconds / 600);
	const rest = (seconds - minutes * 600) / 10;
	const pad = (number: string, length: number) => number.padStart(length, '0');
	return `${degrees}°${pad(String(minutes), 2)}'${pad(rest.toFixed(1), 4)}"${letters[value < 0 ? 1 : 0]}`;
}

export function formatPoint(lat: number, lng: number, format: CoordFormat = 'decimal', places = 5) {
	const east = wrapLng(lng);
	if (format === 'dms') return `${dms(lat, 'NS')} ${dms(east, 'EW')}`;
	if (format === 'mgrs') {
		const grid = toMgrs(lat, east);
		if (grid) return grid;
	}
	return `${lat.toFixed(places)}, ${east.toFixed(places)}`;
}

/* ---------- Reading ---------- */

const NUMBER = String.raw`[-+−]?\d{1,3}(?:[.,]\d+)?`;
const num = (text: string) => Number(text.replace('−', '-').replace(',', '.'));

export interface Found extends LatLng {
	zoom?: number;
}

const found = (lat: number, lng: number, zoom?: number): Found | null =>
	validPoint(lat, lng)
		? { lat, lng, ...(zoom && zoom > 0 && zoom <= 22 ? { zoom: Math.min(20, zoom) } : {}) }
		: null;

/** The place a link to another map shows. */
function fromLink(text: string): Found | null {
	let url: URL;
	try {
		url = new URL(text);
	} catch {
		return null;
	}
	if (url.protocol === 'geo:') {
		const geo = /^(-?[\d.]+),(-?[\d.]+)/.exec(url.pathname);
		const zoom = Number(new URLSearchParams(url.search).get('z')) || undefined;
		return geo ? found(num(geo[1]), num(geo[2]), zoom) : null;
	}
	let path = url.pathname + url.hash;
	try {
		path = decodeURIComponent(path);
	} catch {
		// A broken escape only matters for names, not for numbers.
	}
	const query = url.searchParams;
	const pair = (value: string | null) => {
		const match = value && /^\s*(-?\d+(?:\.\d+)?)\s*[,~]\s*(-?\d+(?:\.\d+)?)/.exec(value);
		return match ? ([Number(match[1]), Number(match[2])] as const) : null;
	};
	const zoom = Number(query.get('z') ?? query.get('zoom') ?? query.get('lvl')) || undefined;
	// The pin of a Google place is more exact than the middle of the picture.
	const pin = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(path);
	const at = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?)z)?/.exec(path);
	if (pin) return found(+pin[1], +pin[2], at?.[3] ? +at[3] : zoom);
	if (at) return found(+at[1], +at[2], at[3] ? +at[3] : zoom);
	const hash = /#(?:map=)?(\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/.exec(path);
	if (hash) return found(+hash[2], +hash[3], +hash[1]);
	if (/(^|\.)yandex\./.test(url.hostname)) {
		// Yandex writes the longitude first.
		const point = pair(query.get('pt') ?? query.get('ll'));
		return point && found(point[1], point[0], zoom);
	}
	if (query.has('mlat') && query.has('mlon'))
		return found(Number(query.get('mlat')), Number(query.get('mlon')), zoom);
	for (const key of ['q', 'query', 'll', 'cp', 'center', 'sll', 'destination', 'viewpoint']) {
		const point = pair(query.get(key));
		if (point) return found(point[0], point[1], zoom);
	}
	const lat = query.get('lat');
	const lng = query.get('lon') ?? query.get('lng') ?? query.get('long');
	return lat && lng ? found(Number(lat), Number(lng), zoom) : null;
}

/** `48°52'57.7"N 37°55'29.3"E` and everything between that and `N48.88 E37.92`. */
function fromAngles(text: string): Found | null {
	const clean = text
		.toUpperCase()
		.replace(/[’′´`]/g, "'")
		.replace(/[”″“]|''/g, '"')
		.replace(/\b(?:LAT(?:ITUDE)?|LON(?:GITUDE)?|LNG)\b[:=]?/g, ' ');
	const part = String.raw`(\d{1,3}(?:[.,]\d+)?)\s*°?\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*['\s]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*"?)?`;
	const after = new RegExp(String.raw`^\s*${part}\s*([NS])[\s,;/]*${part}\s*([EWO])\s*$`).exec(
		clean
	);
	const before = new RegExp(String.raw`^\s*([NS])\s*${part}[\s,;/]*([EWO])\s*${part}\s*$`).exec(
		clean
	);
	const value = (d: string, m = '0', s = '0') => num(d) + num(m) / 60 + num(s) / 3600;
	if (after) {
		const [, d1, m1, s1, ns, d2, m2, s2, ew] = after;
		return found(
			value(d1, m1, s1) * (ns === 'S' ? -1 : 1),
			value(d2, m2, s2) * (ew === 'W' ? -1 : 1)
		);
	}
	if (before) {
		const [, ns, d1, m1, s1, ew, d2, m2, s2] = before;
		return found(
			value(d1, m1, s1) * (ns === 'S' ? -1 : 1),
			value(d2, m2, s2) * (ew === 'W' ? -1 : 1)
		);
	}
	return null;
}

/** Any way of writing a place down as numbers; null when the text is a name. */
export function parsePoint(input: string): Found | null {
	const text = input.trim();
	if (!text || text.length > 2000) return null;
	const link = /\b(?:https?:\/\/|geo:)\S+/i.exec(text);
	if (link) return fromLink(link[0]);
	const plain = new RegExp(
		String.raw`^[([]?\s*(${NUMBER})\s*°?\s*(?:[,;/|]\s*|\s+)(${NUMBER})\s*°?\s*[)\]]?$`
	);
	const match = plain.exec(text);
	if (match) return found(num(match[1]), num(match[2]));
	return fromAngles(text) ?? fromMgrs(text);
}
