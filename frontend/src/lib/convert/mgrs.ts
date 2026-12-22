/** Military Grid Reference System on WGS 84, both ways. Pure and testable.
 *
 *  Transverse Mercator with the Krüger series (accurate to well below a millimetre inside
 *  a zone). The polar regions use another grid and are left out. */
import type { LatLon } from '../coords.js';

const A = 6_378_137;
const F = 1 / 298.257223563;
const K0 = 0.9996;
const E = Math.sqrt(F * (2 - F));
const N = F / (2 - F);
/** Radius of the rectifying sphere. */
const R = (A / (1 + N)) * (1 + N ** 2 / 4 + N ** 4 / 64);
const ALPHA = [
	N / 2 - (2 / 3) * N ** 2 + (5 / 16) * N ** 3,
	(13 / 48) * N ** 2 - (3 / 5) * N ** 3,
	(61 / 240) * N ** 3
];
const BETA = [
	N / 2 - (2 / 3) * N ** 2 + (37 / 96) * N ** 3,
	(1 / 48) * N ** 2 + (1 / 15) * N ** 3,
	(17 / 480) * N ** 3
];
const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (value: number) => (value * 180) / Math.PI;

const BANDS = 'CDEFGHJKLMNPQRSTUVWX';
/** Letters of the 100 km squares; I and O are left out, they look like 1 and 0. */
const COLUMNS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'];
const ROWS = 'ABCDEFGHJKLMNPQRSTUV';

/** The zone, with the exceptions for south-west Norway and Svalbard. */
function zoneOf({ lat, lon }: LatLon): number {
	if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) return 32;
	if (lat >= 72 && lon >= 0 && lon < 42) return lon < 9 ? 31 : lon < 21 ? 33 : lon < 33 ? 35 : 37;
	return Math.min(Math.floor((lon + 180) / 6), 59) + 1;
}

const centre = (zone: number) => zone * 6 - 183;

function toUtm(point: LatLon, zone: number): { east: number; north: number } {
	const phi = rad(point.lat);
	const lambda = rad(point.lon - centre(zone));
	const t = Math.sinh(Math.atanh(Math.sin(phi)) - E * Math.atanh(E * Math.sin(phi)));
	const xi = Math.atan2(t, Math.cos(lambda));
	const eta = Math.atanh(Math.sin(lambda) / Math.hypot(1, t));
	let east = eta;
	let north = xi;
	ALPHA.forEach((alpha, i) => {
		const k = 2 * (i + 1);
		east += alpha * Math.cos(k * xi) * Math.sinh(k * eta);
		north += alpha * Math.sin(k * xi) * Math.cosh(k * eta);
	});
	return {
		east: 500_000 + K0 * R * east,
		north: K0 * R * north + (point.lat < 0 ? 10_000_000 : 0)
	};
}

function fromUtm(zone: number, east: number, north: number, south: boolean): LatLon {
	const xi = (north - (south ? 10_000_000 : 0)) / (K0 * R);
	const eta = (east - 500_000) / (K0 * R);
	let xi1 = xi;
	let eta1 = eta;
	BETA.forEach((beta, i) => {
		const k = 2 * (i + 1);
		xi1 -= beta * Math.sin(k * xi) * Math.cosh(k * eta);
		eta1 -= beta * Math.cos(k * xi) * Math.sinh(k * eta);
	});
	const chi = Math.asin(Math.sin(xi1) / Math.cosh(eta1));
	// From the conformal back to the geodetic latitude; three rounds reach the last digit.
	let phi = chi;
	for (let round = 0; round < 6; round++) {
		phi = Math.asin(Math.tanh(Math.atanh(Math.sin(chi)) + E * Math.atanh(E * Math.sin(phi))));
	}
	return { lat: deg(phi), lon: centre(zone) + deg(Math.atan2(Math.sinh(eta1), Math.cos(xi1))) };
}

/** `36U UB 24312 91877`, or null near the poles. */
export function toMgrs(point: LatLon): string | null {
	if (point.lat < -80 || point.lat > 84) return null;
	const zone = zoneOf(point);
	const { east, north } = toUtm(point, zone);
	const band = BANDS[Math.min(Math.floor((point.lat + 80) / 8), 19)];
	const column = COLUMNS[(zone - 1) % 3][Math.floor(east / 100_000) - 1];
	const row = ROWS[(Math.floor(north / 100_000) + (zone % 2 ? 0 : 5)) % 20];
	const digits = (value: number) => String(Math.floor(value % 100_000)).padStart(5, '0');
	return `${zone}${band} ${column}${row} ${digits(east)} ${digits(north)}`;
}

/** Reads a grid reference with 1 to 5 digits per axis; the point is the middle of its square. */
export function parseMgrs(text: string): LatLon | null {
	const match = text
		.toUpperCase()
		.replace(/\s+/g, '')
		.match(/^(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])((?:\d\d){1,5})$/);
	if (!match) return null;
	const zone = Number(match[1]);
	const column = COLUMNS[(zone - 1) % 3]?.indexOf(match[3]) ?? -1;
	if (zone < 1 || zone > 60 || column < 0) return null;
	const size = 10 ** (5 - match[5].length / 2);
	const half = match[5].length / 2;
	const east = (column + 1) * 100_000 + (Number(match[5].slice(0, half)) + 0.5) * size;
	const row = (ROWS.indexOf(match[4]) + (zone % 2 ? 0 : 15)) % 20;
	const inRow = row * 100_000 + (Number(match[5].slice(half)) + 0.5) * size;
	// The row letters repeat every 2000 km; the band says which repetition is meant.
	const south = match[2] < 'N';
	const bandStart = BANDS.indexOf(match[2]) * 8 - 80;
	const lowest = toUtm({ lat: bandStart, lon: centre(zone) }, zone).north;
	for (let north = inRow; north < 10_000_000; north += 2_000_000) {
		if (north < lowest - 100_000) continue;
		const point = fromUtm(zone, east, north, south);
		const top = bandStart + (match[2] === 'X' ? 12 : 8);
		return point.lat >= bandStart - 1 && point.lat <= top + 1 ? point : null;
	}
	return null;
}
