/** Geometry of the small world map in the converters (Mercator). Pure and testable. */
import type { LatLon } from '../coords.js';

interface Shape {
	/** Polygon rings as [lon, lat] pairs. */
	rings: [number, number][][];
}

/** Width and height of the world in map units. */
export const WORLD_SIZE = 1000;
const LIMIT = 85.0511;
const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (value: number) => (value * 180) / Math.PI;

/** Map position of a place; longitudes beyond 180 degrees run on to the right. */
export function place({ lat, lon }: LatLon): [x: number, y: number] {
	const phi = rad(Math.max(-LIMIT, Math.min(LIMIT, lat)));
	const y = Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI);
	return [((lon + 180) / 360) * WORLD_SIZE, (0.5 - y) * WORLD_SIZE];
}

/** All land as one SVG path, without the borders between countries: some are disputed, and
 *  finding a place on the globe does not need them. */
export function landPath(shapes: readonly Shape[]): string {
	return shapes
		.flatMap((shape) => shape.rings)
		.map((ring) => {
			const points = ring.map(([lon, lat]) => {
				const [x, y] = place({ lat, lon });
				return `${x.toFixed(2)} ${y.toFixed(2)}`;
			});
			return `M${points.join('L')}Z`;
		})
		.join('');
}

/** Points along the shortest way between two places. Longitudes run on across the date line
 *  instead of jumping to the other edge. */
export function shortestWay(from: LatLon, to: LatLon, steps = 48): LatLon[] {
	const vector = ({ lat, lon }: LatLon) => [
		Math.cos(rad(lat)) * Math.cos(rad(lon)),
		Math.cos(rad(lat)) * Math.sin(rad(lon)),
		Math.sin(rad(lat))
	];
	const a = vector(from);
	const b = vector(to);
	const angle = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
	if (angle < 1e-9) return [from, to];
	const way: LatLon[] = [];
	for (let i = 0; i <= steps; i++) {
		const f = i / steps;
		const [p, q] = [Math.sin((1 - f) * angle), Math.sin(f * angle)].map((v) => v / Math.sin(angle));
		const [x, y, z] = a.map((value, axis) => p * value + q * b[axis]);
		let lon = deg(Math.atan2(y, x));
		const last = way.at(-1)?.lon ?? from.lon;
		while (lon - last > 180) lon -= 360;
		while (lon - last < -180) lon += 360;
		way.push({ lat: deg(Math.atan2(z, Math.hypot(x, y))), lon });
	}
	return way;
}

export interface View {
	/** The middle of the picture, in map units. */
	x: number;
	y: number;
	/** Pixels of the picture per map unit. */
	scale: number;
}

/** The section of the world that shows all places with some air around them. */
export function viewOf(places: readonly LatLon[], width: number, height: number): View {
	const points = places.map(place);
	const xs = points.map(([x]) => x);
	const ys = points.map(([, y]) => y);
	const [left, right] = [Math.min(...xs), Math.max(...xs)];
	const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
	const scale = Math.min(
		width / Math.max((right - left) * 1.35, 105),
		height / Math.max((bottom - top) * 1.6, 50)
	);
	return { x: (left + right) / 2, y: (top + bottom) / 2, scale: Math.max(scale, width / 1000) };
}
