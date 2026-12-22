/**
 * The world as a drawing: one path per country in the Equal Earth projection. It keeps areas
 * comparable, which a map that is shaded by values needs. The outlines weigh about 230 kB, so
 * this module is imported on demand. Unit-tested in `tests/frontend/intelLands.test.ts`.
 */
import { WORLD } from './world.js';

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}
export interface Land {
	code: string;
	/** Outlines on the map, the largest first; none for states that are drawn as a dot. */
	rings: [number, number][][];
	/** The same as a path; empty for a dot. */
	path: string;
	/** Middle of the largest part, so islands far away do not pull it out to sea. */
	centre: [number, number];
	/** Around the main part and what lies close to it. */
	box: Box;
	/** Countries with a common border. */
	neighbours: string[];
}

export const WIDTH = 1000;
const NORTH = 83.7;
/** Antarctica is left out: no news from there, and it would take a fifth of the height. */
const SOUTH = -56;

const [A1, A2, A3, A4] = [1.340264, -0.081106, 0.000893, 0.003796];
const M = Math.sqrt(3) / 2;

/** Equal Earth (Šavrič, Patterson and Jenny, 2018), in radians. */
function equalEarth(lng: number, lat: number): [number, number] {
	const angle = Math.asin(M * Math.sin((lat * Math.PI) / 180));
	const a2 = angle * angle;
	const a6 = a2 * a2 * a2;
	return [
		(((lng * Math.PI) / 180) * Math.cos(angle)) /
			(M * (A1 + 3 * A2 * a2 + a6 * (7 * A3 + 9 * A4 * a2))),
		angle * (A1 + A2 * a2 + a6 * (A3 + A4 * a2))
	];
}
const SCALE = WIDTH / (2 * equalEarth(180, 0)[0]);
const TOP = equalEarth(0, NORTH)[1];
export const HEIGHT = Math.round((TOP - equalEarth(0, SOUTH)[1]) * SCALE);

export function project(lng: number, lat: number): [number, number] {
	const [x, y] = equalEarth(lng, lat);
	return [x * SCALE + WIDTH / 2, (TOP - y) * SCALE];
}

/** Points as a path. Steps from one to the next take half the characters of positions. */
function line(points: [number, number][]): string {
	let [x, y] = [0, 0];
	const text = (tenths: number) => String(tenths / 10).replace('0.', '.');
	return points
		.map((point, index) => {
			const [nextX, nextY] = [Math.round(point[0] * 10), Math.round(point[1] * 10)];
			const step = `${text(nextX - x)} ${text(nextY - y)}`.replace(' -', '-');
			[x, y] = [nextX, nextY];
			return `${index > 1 ? ' ' : index ? 'l' : 'M'}${step}`;
		})
		.join('')
		.replaceAll(' -', '-');
}

function boxOf(points: [number, number][]): Box {
	const xs = points.map(([x]) => x);
	const ys = points.map(([, y]) => y);
	const x = Math.min(...xs);
	const y = Math.min(...ys);
	return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
const around = (a: Box, b: Box): Box => {
	const x = Math.min(a.x, b.x);
	const y = Math.min(a.y, b.y);
	return {
		x,
		y,
		w: Math.max(a.x + a.w, b.x + b.w) - x,
		h: Math.max(a.y + a.h, b.y + b.h) - y
	};
};
/** Empty space between two boxes; 0 when they touch. */
const gap = (a: Box, b: Box) =>
	Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);

/** Area and middle of one ring (shoelace formula). */
function middle(ring: [number, number][]): { area: number; at: [number, number] } {
	let area = 0;
	let x = 0;
	let y = 0;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
		area += cross;
		x += (ring[j][0] + ring[i][0]) * cross;
		y += (ring[j][1] + ring[i][1]) * cross;
	}
	return area
		? { area: Math.abs(area / 2), at: [x / (3 * area), y / (3 * area)] }
		: { area: 0, at: ring[0] };
}

/** States without an outline in this resolution, by their capital or main island. */
const DOTS: Record<string, [number, number]> = {
	AD: [1.52, 42.51],
	BB: [-59.55, 13.18],
	BH: [50.55, 26.05],
	CV: [-23.6, 15.1],
	HK: [114.17, 22.32],
	KM: [43.3, -11.65],
	LI: [9.53, 47.14],
	MC: [7.42, 43.74],
	MO: [113.55, 22.16],
	MT: [14.42, 35.89],
	MU: [57.55, -20.25],
	MV: [73.5, 4.18],
	SC: [55.47, -4.65],
	SG: [103.82, 1.35],
	SM: [12.45, 43.94],
	VA: [12.45, 41.9],
	WS: [-172.1, -13.76]
};

/** Which countries share a border: neighbouring outlines use the same points there. */
function bordersOf(): Map<string, Set<string>> {
	const at = new Map<string, Set<string>>();
	for (const { code, rings } of WORLD)
		for (const point of rings.flat()) {
			const key = point.join();
			at.set(key, (at.get(key) ?? new Set()).add(code));
		}
	const out = new Map<string, Set<string>>();
	for (const codes of at.values())
		if (codes.size > 1)
			for (const a of codes)
				for (const b of codes) if (a !== b) out.set(a, (out.get(a) ?? new Set()).add(b));
	return out;
}

function build(): Map<string, Land> {
	const borders = bordersOf();
	const lands = new Map<string, Land>();
	for (const { code, rings } of WORLD) {
		if (code === 'AQ') continue;
		const parts = rings
			.map((ring) => ring.map(([lng, lat]) => project(lng, lat)))
			.map((points) => ({ points, box: boxOf(points), ...middle(points) }))
			.sort((a, b) => b.area - a.area);
		let box = parts[0].box;
		// Islands close by belong to the view of a country, overseas territories do not.
		for (let grown = true; grown;) {
			grown = false;
			for (const part of parts) {
				const next = around(box, part.box);
				if (gap(box, part.box) > 15 || (next.w === box.w && next.h === box.h)) continue;
				box = next;
				grown = true;
			}
		}
		lands.set(code, {
			code,
			rings: parts.map(({ points }) => points),
			path: parts.map(({ points }) => `${line(points)}Z`).join(''),
			centre: parts[0].at,
			box,
			neighbours: [...(borders.get(code) ?? [])]
		});
	}
	for (const [code, [lng, lat]] of Object.entries(DOTS)) {
		const centre = project(lng, lat);
		const [x, y] = centre;
		lands.set(code, {
			code,
			rings: [],
			path: '',
			centre,
			box: { x, y, w: 0, h: 0 },
			neighbours: []
		});
	}
	return lands;
}

export const LANDS = build();

const meridian = (lng: number) =>
	Array.from({ length: 29 }, (_, i) => project(lng, SOUTH + ((NORTH - SOUTH) * i) / 28));

/** The edge of the projection, for the sea. */
export const SEA = `${line([...meridian(-180), ...meridian(180).reverse()])}Z`;
/** A line every 30 degrees. */
export const GRID = [
	...[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((lng) => line(meridian(lng))),
	...[-30, 0, 30, 60].map((lat) => line([project(-180, lat), project(180, lat)]))
].join('');

// ── Parts of the world ──────────────────────────────────────────────────────

export const VIEWS = ['world', 'europe', 'mideast', 'asia', 'africa', 'americas'] as const;
export type ViewId = (typeof VIEWS)[number];

/** West, south, east, north. */
const EDGES: Record<Exclude<ViewId, 'world'>, [number, number, number, number]> = {
	europe: [-11, 35, 45, 70],
	mideast: [24, 12, 64, 43],
	asia: [62, -11, 148, 54],
	africa: [-19, -35, 52, 38],
	americas: [-128, -54, -34, 60]
};

export const WHOLE: Box = { x: 0, y: 0, w: WIDTH, h: HEIGHT };

export function viewBox(id: ViewId): Box {
	if (id === 'world') return WHOLE;
	const [west, south, east, north] = EDGES[id];
	const middleLng = (west + east) / 2;
	const middleLat = Math.min(Math.max(0, south), north);
	return boxOf([
		project(west, south),
		project(east, south),
		project(west, north),
		project(east, north),
		project(middleLng, north),
		project(middleLng, south),
		project(west, middleLat),
		project(east, middleLat)
	]);
}

// ── Cut-outs ────────────────────────────────────────────────────────────────

/** How far the map can be enlarged; closer than this the outlines look angular. */
const CLOSEST = 16;

/** Keeps one side on the map, and centres it where there is more room than map. */
const hold = (from: number, size: number, all: number) =>
	size >= all ? (all - size) / 2 : Math.min(Math.max(from, 0), all - size);

/** The cut-out with the given proportions (height / width) that shows a box. */
export function frame({ x, y, w, h }: Box, ratio: number): Box {
	const most = Math.max(WIDTH, HEIGHT / ratio);
	const width = Math.min(most, Math.max(most / CLOSEST, w, h / ratio));
	const height = width * ratio;
	return {
		x: hold(x + w / 2 - width / 2, width, WIDTH),
		y: hold(y + h / 2 - height / 2, height, HEIGHT),
		w: width,
		h: height
	};
}

/** Enlarged by a factor; what lies at (x, y) stays where it is on the screen. */
export function zoomed(box: Box, factor: number, x: number, y: number, ratio: number): Box {
	const { w } = frame({ ...box, w: box.w / factor, h: 0 }, ratio);
	const by = w / box.w;
	return frame({ x: x - (x - box.x) * by, y: y - (y - box.y) * by, w, h: w * ratio }, ratio);
}

/** A box with room around it, and never closer than makes sense for simplified outlines. */
export function roomy({ x, y, w, h }: Box, room = 0.25, least = 60): Box {
	const width = Math.max(w * (1 + 2 * room), least);
	const height = Math.max(h * (1 + 2 * room), least * 0.6);
	return { x: x + w / 2 - width / 2, y: y + h / 2 - height / 2, w: width, h: height };
}

/** Countries with a common border, and where these are few the closest others. */
export function nearby(code: string, least = 5): string[] {
	const land = LANDS.get(code);
	if (!land) return [];
	// To the coast, not to the middle: from Malta to Sicily, not to Tuscany.
	const [x, y] = land.centre;
	const far = ({ rings, centre }: Land) =>
		Math.min(...[centre, ...rings.flat()].map((point) => Math.hypot(point[0] - x, point[1] - y)));
	const others = [...LANDS.values()]
		.filter((other) => other !== land && !land.neighbours.includes(other.code))
		.map((other) => ({ code: other.code, far: far(other) }))
		.sort((a, b) => a.far - b.far)
		.slice(0, Math.max(0, least - land.neighbours.length));
	return [...land.neighbours, ...others.map((other) => other.code)];
}

export interface Surroundings {
	box: Box;
	/** `flag`: there is room for one at the centre. */
	lands: { code: string; path: string; centre: [number, number]; flag: boolean }[];
}

/** A country with everything that can be seen around it: a map that is small enough to be
 *  sent with the page. */
export function surroundings(code: string, ratio: number): Surroundings | null {
	const land = LANDS.get(code);
	if (!land) return null;
	const box = frame(roomy(land.box, 0.45, 95), ratio);
	// What is closer together than this cannot be told apart on a map a few hundred pixels wide.
	const least = box.w / 420;
	const lands = [...LANDS.values()].flatMap(({ code, rings, centre }) => {
		if (!rings.length)
			return meets({ x: centre[0], y: centre[1], w: 0, h: 0 }, box)
				? [{ code, path: '', centre }]
				: [];
		const path = rings
			.filter((ring) => meets(boxOf(ring), box))
			.map((ring) => thin(ring, least))
			.filter((ring) => ring.length > 3)
			.map((ring) => `${line(ring)}Z`)
			.join('');
		return path || code === land.code ? [{ code, path, centre }] : [];
	});
	const round = (value: number) => Math.round(value * 10) / 10;
	return {
		box,
		lands: lands.map(({ code: other, path, centre: [x, y] }) => {
			const inside =
				x > box.x + box.w * 0.04 &&
				x < box.x + box.w * 0.96 &&
				y > box.y + box.h * 0.07 &&
				y < box.y + box.h * 0.93;
			return {
				code: other,
				path,
				centre: [round(x), round(y)] as [number, number],
				flag: other !== code && inside && LANDS.get(other)!.box.w > box.w * 0.05
			};
		})
	};
}
/** An outline without the points that lie closer than `least` to the one before. */
function thin(ring: [number, number][], least: number): [number, number][] {
	const out = [ring[0]];
	for (const point of ring) {
		const last = out[out.length - 1];
		if (Math.hypot(point[0] - last[0], point[1] - last[1]) >= least) out.push(point);
	}
	return out;
}
const meets = (a: Box, b: Box) =>
	a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;

/** The country whose middle is closest, for fingers that miss a small state. */
export function nearest(
	x: number,
	y: number,
	within: number,
	among: (code: string) => boolean = () => true
): string | null {
	let best: string | null = null;
	let shortest = within;
	for (const { code, centre } of LANDS.values()) {
		const distance = Math.hypot(centre[0] - x, centre[1] - y);
		if (distance < shortest && among(code)) {
			best = code;
			shortest = distance;
		}
	}
	return best;
}
