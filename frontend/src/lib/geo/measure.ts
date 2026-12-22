/** Distances, directions and areas on the globe. Unit-tested in `tests/frontend/geoMeasure.test.ts`. */
export type LngLat = [number, number];

/** Places with facts about them, in the form in which the map takes them (GeoJSON). */
export interface PointData<Facts extends object = object> {
	type: 'FeatureCollection';
	features: {
		type: 'Feature';
		geometry: { type: 'Point'; coordinates: LngLat };
		properties: Facts;
	}[];
}

export const EARTH = 6_371_008.8;
const RAD = Math.PI / 180;

/** Metres between two points along the great circle. */
export function distance([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
	const dLat = (lat2 - lat1) * RAD;
	const dLng = (lng2 - lng1) * RAD;
	const h =
		Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLng / 2) ** 2;
	return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Direction from the first point to the second, 0 = north, clockwise. */
export function bearing([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
	const dLng = (lng2 - lng1) * RAD;
	const y = Math.sin(dLng) * Math.cos(lat2 * RAD);
	const x =
		Math.cos(lat1 * RAD) * Math.sin(lat2 * RAD) -
		Math.sin(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.cos(dLng);
	return (Math.atan2(y, x) / RAD + 360) % 360;
}

/** The point that lies `metres` away in a direction. */
export function destination([lng, lat]: LngLat, metres: number, direction: number): LngLat {
	const d = metres / EARTH;
	const b = direction * RAD;
	const sin = Math.sin(lat * RAD) * Math.cos(d) + Math.cos(lat * RAD) * Math.sin(d) * Math.cos(b);
	const phi = Math.asin(Math.max(-1, Math.min(1, sin)));
	const lambda =
		lng * RAD +
		Math.atan2(
			Math.sin(b) * Math.sin(d) * Math.cos(lat * RAD),
			Math.cos(d) - Math.sin(lat * RAD) * Math.sin(phi)
		);
	return [lambda / RAD, phi / RAD];
}

export const pathLength = (points: LngLat[]) =>
	points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0);

/** Square metres inside a closed outline. */
export function polygonArea(points: LngLat[]): number {
	if (points.length < 3) return 0;
	let sum = 0;
	points.forEach(([lng, lat], i) => {
		const [nextLng, nextLat] = points[(i + 1) % points.length];
		sum += (nextLng - lng) * RAD * (2 + Math.sin(lat * RAD) + Math.sin(nextLat * RAD));
	});
	return Math.abs((sum * EARTH * EARTH) / 2);
}

/** A circle on the globe as an outline; wide ones look stretched on a flat map, as they should. */
export const ring = (centre: LngLat, radius: number, steps = 96): LngLat[] =>
	Array.from({ length: steps }, (_, i) => destination(centre, radius, (360 / steps) * i));

/** The point after a part of a path's length: halfway, unless told otherwise. */
export function middleOf(points: LngLat[], part = 0.5): LngLat {
	const goal = pathLength(points) * part;
	let walked = 0;
	for (let i = 1; i < points.length; i++) {
		const step = distance(points[i - 1], points[i]);
		if (step && walked + step >= goal) {
			const share = (goal - walked) / step;
			const [a, b] = [points[i - 1], points[i]];
			return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
		}
		walked += step;
	}
	return points[0];
}

/** What a window of the usual size shows around a place; `zoom` counts as in most web maps. */
export function edgesAt(lat: number, lng: number, zoom: number, w = 1000, h = 600): Edges {
	const unit = 360 / (256 * 2 ** zoom);
	const flat = Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
	const up = (h / 2) * unit * (Math.PI / 180);
	const back = (y: number) => (Math.atan(Math.exp(y)) * 360) / Math.PI - 90;
	const side = (w / 2) * unit;
	return [lng - side, back(flat - up), lng + side, back(flat + up)];
}

/** West, south, east and north edge of a piece of the map. */
export type Edges = [number, number, number, number];

/** The edges around everything given. */
export function boundsOf(points: LngLat[]): Edges | null {
	if (!points.length) return null;
	const lngs = points.map((point) => point[0]);
	const lats = points.map((point) => point[1]);
	return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

const digits = (value: number) => (value < 10 ? 2 : value < 100 ? 1 : 0);

export function formatDistance(metres: number, locale: string): string {
	const km = metres >= 1000;
	const value = km ? metres / 1000 : metres;
	return new Intl.NumberFormat(locale, {
		style: 'unit',
		unit: km ? 'kilometer' : 'meter',
		maximumFractionDigits: km ? digits(value) : value < 10 ? 1 : 0
	}).format(value);
}

export function formatArea(squareMetres: number, locale: string): string {
	const km = squareMetres >= 1e6;
	const hectare = !km && squareMetres >= 1e4;
	const value = squareMetres / (km ? 1e6 : hectare ? 1e4 : 1);
	const number = value.toLocaleString(locale, {
		maximumFractionDigits: km || hectare ? digits(value) : 0
	});
	return `${number} ${km ? 'km²' : hectare ? 'ha' : 'm²'}`;
}

/** The longest round distance that fits into the given one: 1, 2 or 5 with zeros. */
export function roundBelow(metres: number): number {
	const power = 10 ** Math.floor(Math.log10(metres));
	const lead = metres / power;
	return (lead >= 5 ? 5 : lead >= 2 ? 2 : 1) * power;
}

/** Metres covered by one pixel at a latitude (512 px tiles, as MapLibre counts zoom). */
export const metresPerPixel = (lat: number, zoom: number) =>
	(2 * Math.PI * 6378137 * Math.cos(lat * RAD)) / (512 * 2 ** zoom);

/**
 * Zoom level and middle at which all places fit into a box of this size, for a map turned by
 * `bearing` degrees. A single place gives the closest look.
 */
export function fitCamera(points: LngLat[], w: number, h: number, bearing = 0, closest = 18.5) {
	const angle = (bearing * Math.PI) / 180;
	const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
	// The flat world of the map: one unit from side to side, seen with the bearing at the top.
	const flat = points.map(([lng, lat]) => {
		const x = lng / 360;
		const y = -Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
		return [x * cos + y * sin, y * cos - x * sin];
	});
	const span = [0, 1].map((axis) => {
		const values = flat.map((point) => point[axis]);
		return [Math.min(...values), Math.max(...values)];
	});
	const [x, y] = span.map(([from, to]) => (from + to) / 2);
	const room = Math.min(
		...span.map(([from, to], axis) => (axis ? h : w) / Math.max(to - from, 1e-12))
	);
	const [east, south] = [x * cos - y * sin, x * sin + y * cos];
	return {
		zoom: Math.min(closest, Math.log2(room / 512)),
		lng: east * 360,
		lat: (Math.atan(Math.exp(-south * 2 * Math.PI)) * 360) / Math.PI - 90
	};
}
