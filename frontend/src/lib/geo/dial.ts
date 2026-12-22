/** The sun's way across the sky as a dial on the map: its edge is the horizon, its middle the
 *  sky straight above. Unit-tested in `tests/frontend/geoPanels.test.ts`. */
import type { LatLng } from './coords.js';
import { boxPath, circlePath, polyline, type Dot, type Mark } from './scene.js';
import { shadowDirection, solarDay, sunAt, sunDay } from './sun.js';

const RAD = Math.PI / 180;
const SUN = '#ffd21f';
const SHADE = '#0b1524';

export interface DialInput {
	middle: Dot;
	radius: number;
	/** Direction the top of the map points in. */
	bearing: number;
	place: LatLng;
	day: number;
	time: number;
	/** Text at the sun and at sunrise and sunset. */
	clock: (time: number) => string;
	/** Letter for north. */
	north: string;
}

export function sunDial({
	middle,
	radius,
	bearing,
	place,
	day,
	time,
	clock,
	north
}: DialInput): Mark[] {
	const spot = (azimuth: number, elevation: number): Dot => {
		const far = radius * (1 - Math.max(0, elevation) / 90);
		const angle = (azimuth - bearing) * RAD;
		return [middle[0] + far * Math.sin(angle), middle[1] - far * Math.cos(angle)];
	};
	const marks: Mark[] = [
		{ kind: 'path', d: circlePath(...middle, radius), fill: '#0a1a30', fillOpacity: 0.38 },
		{ kind: 'path', d: circlePath(...middle, radius), stroke: '#ffffff', width: 1.5, opacity: 0.8 },
		{
			kind: 'path',
			d: circlePath(...middle, radius / 2),
			stroke: '#ffffff',
			width: 1,
			opacity: 0.25,
			dash: [3, 5]
		}
	];
	const label = (azimuth: number, text: string, colour = '#ffffff') => {
		const angle = (azimuth - bearing) * RAD;
		const [x, y] = [
			middle[0] + (radius + 24) * Math.sin(angle),
			middle[1] - (radius + 15) * Math.cos(angle)
		];
		const w = text.length * 7 + 12;
		marks.push(
			{
				kind: 'path',
				d: boxPath({ x: x - w / 2, y: y - 9, w, h: 18 }, 6),
				fill: '#0a1a30',
				fillOpacity: 0.8
			},
			{
				kind: 'text',
				x,
				y: y + 4,
				text,
				size: 11.5,
				weight: 700,
				fill: colour,
				family: 'text',
				anchor: 'middle'
			}
		);
	};
	label(0, north);

	const { rise, set } = sunDay(day, place);
	const [from, to] = solarDay(day, place.lng);
	const course: Dot[] = [];
	for (let at = rise ?? from; at < (set ?? to); at += 600_000) {
		const { azimuth, elevation } = sunAt(at, place);
		if (elevation >= 0) course.push(spot(azimuth, elevation));
	}
	if (course.length > 1)
		marks.push({ kind: 'path', d: polyline(course), stroke: SUN, width: 2.5, opacity: 0.9 });
	for (const moment of [rise, set]) {
		if (moment === null) continue;
		const { azimuth } = sunAt(moment, place);
		marks.push({
			kind: 'path',
			d: polyline([middle, spot(azimuth, 0)]),
			stroke: SUN,
			width: 1.2,
			opacity: 0.55,
			dash: [4, 4]
		});
		label(azimuth, clock(moment), '#ffe58a');
	}

	const sun = sunAt(time, place);
	if (sun.elevation > 0) {
		const at = spot(sun.azimuth, sun.elevation);
		const shade = spot(shadowDirection(sun.azimuth), 0);
		marks.push(
			{ kind: 'path', d: polyline([middle, shade]), stroke: '#ffffff', width: 7, opacity: 0.55 },
			{ kind: 'path', d: polyline([middle, shade]), stroke: SHADE, width: 4.5 },
			{ kind: 'path', d: polyline([middle, at]), stroke: SUN, width: 2 },
			{ kind: 'path', d: circlePath(...at, 9), fill: SUN, stroke: '#ffffff', width: 2 }
		);
	}
	marks.push({
		kind: 'path',
		d: circlePath(...middle, 3.5),
		fill: '#ffffff',
		stroke: SHADE,
		width: 1.5
	});
	return marks;
}
