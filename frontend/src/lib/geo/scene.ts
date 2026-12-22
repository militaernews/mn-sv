/**
 * A drawn map as a list of plain shapes on the screen. The page shows them as SVG and the
 * export paints the same list onto the picture, so both always look alike. Unit-tested in
 * `tests/frontend/geoScene.test.ts`.
 */
import { roughMeasure, wrap, type Family, type Measure } from '#lib/pictureText.js';
import { sizeOf, type Item, type SymbolId } from './board.js';
import { destination, formatArea, formatDistance, middleOf, ring, type LngLat } from './measure.js';

export type Dot = [number, number];
/** Where a place is on the screen; null when it cannot be seen. */
export type Project = (point: LngLat) => Dot | null;

export interface PathMark {
	kind: 'path';
	d: string;
	stroke?: string;
	width?: number;
	fill?: string;
	/** Of the filling only. */
	fillOpacity?: number;
	opacity?: number;
	dash?: [number, number];
	/** Moves and scales the path, for icons drawn on a 24-pixel grid. */
	at?: { x: number; y: number; scale: number };
}
export interface TextMark {
	kind: 'text';
	x: number;
	y: number;
	text: string;
	size: number;
	weight: number;
	fill: string;
	family: Family;
	anchor?: 'start' | 'middle' | 'end';
}
export type Mark = PathMark | TextMark;

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Drawn {
	item: Item;
	marks: Mark[];
	/** The coloured sign with the text; null without one. */
	plate: Box | null;
	/** Where the label belongs. */
	anchor: Dot;
	/** What a finger or pointer can grab, as a path. */
	hit: string;
	/** Lines are grabbed along their course, everything else on its surface. */
	thin: boolean;
}

/* ---------- Small geometry ---------- */

const n = (value: number) => String(Math.round(value * 10) / 10);
export const polyline = (dots: Dot[], closed = false) =>
	dots.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('') +
	(closed && dots.length ? 'Z' : '');
export const circlePath = (x: number, y: number, r: number) =>
	`M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
export function boxPath({ x, y, w, h }: Box, radius: number) {
	const r = Math.min(radius, w / 2, h / 2);
	return `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(r)}v${n(h - 2 * r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}h${n(2 * r - w)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}v${n(2 * r - h)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(-r)}Z`;
}

const star = (x: number, y: number, outer: number, inner: number, points: number) =>
	polyline(
		Array.from({ length: points * 2 }, (_, i): Dot => {
			const r = i % 2 ? inner : outer;
			const angle = (Math.PI / points) * i - Math.PI / 2;
			return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
		}),
		true
	);

/** A soft course through all points. */
export function smooth(dots: Dot[], step = 10): Dot[] {
	if (dots.length < 3) return dots;
	const out: Dot[] = [dots[0]];
	for (let i = 0; i < dots.length - 1; i++) {
		const [a, b, c, d] = [dots[i - 1] ?? dots[i], dots[i], dots[i + 1], dots[i + 2] ?? dots[i + 1]];
		const parts = Math.min(40, Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)));
		for (let k = 1; k <= parts; k++) {
			const t = k / parts;
			const mix = (p0: number, p1: number, p2: number, p3: number) =>
				0.5 *
				(2 * p1 +
					(p2 - p0) * t +
					(2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
					(3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
			out.push([mix(a[0], b[0], c[0], d[0]), mix(a[1], b[1], c[1], d[1])]);
		}
	}
	return out;
}

/** The broad arrow of battle maps: narrow at its start, with the tip on the last point. */
export function arrowShape(points: Dot[], k = 1): Dot[] {
	const dots = smooth(points);
	const walked = [0];
	for (let i = 1; i < dots.length; i++)
		walked.push(
			walked[i - 1] + Math.hypot(dots[i][0] - dots[i - 1][0], dots[i][1] - dots[i - 1][1])
		);
	const total = walked.at(-1)!;
	if (total < 2) return [];
	const head = Math.min(26 * k, total * 0.55);
	const grown = head / 26;
	const neck = total - head * 0.86;
	const left: Dot[] = [];
	const right: Dot[] = [];
	const side = (i: number, at: Dot, half: number) => {
		const [from, to] = [dots[Math.max(0, i - 1)], dots[Math.min(dots.length - 1, i + 1)]];
		const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
		const [nx, ny] = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length];
		left.push([at[0] + nx * half, at[1] + ny * half]);
		right.push([at[0] - nx * half, at[1] - ny * half]);
	};
	const half = (at: number) => (2 + 5 * (at / total)) * grown;
	let last = 0;
	for (; last < dots.length && walked[last] < neck; last++)
		side(last, dots[last], half(walked[last]));
	const before = dots[Math.max(0, last - 1)];
	const after = dots[Math.min(last, dots.length - 1)];
	const share = (neck - walked[Math.max(0, last - 1)]) / (walked[last] - walked[last - 1] || 1);
	const base: Dot = [
		before[0] + (after[0] - before[0]) * share,
		before[1] + (after[1] - before[1]) * share
	];
	side(last, base, half(neck));
	side(last, base, 14 * grown);
	return [...left, dots.at(-1)!, ...right.reverse()];
}

/** Middle of an outline by its surface, not by its corners. */
function centroid(dots: Dot[]): Dot {
	let [area, x, y] = [0, 0, 0];
	dots.forEach(([ax, ay], i) => {
		const [bx, by] = dots[(i + 1) % dots.length];
		const cross = ax * by - bx * ay;
		area += cross;
		x += (ax + bx) * cross;
		y += (ay + by) * cross;
	});
	if (Math.abs(area) < 1) return dots[0];
	return [x / (3 * area), y / (3 * area)];
}

/* ---------- Colour ---------- */

const channel = (hex: string, at: number) => {
	const value = parseInt(hex.slice(at, at + 2), 16) / 255;
	return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
export const DARK_INK = '#0a1628';
/** Dark or white text, whichever reads better on a colour. */
export function inkOn(hex: string): string {
	const light = 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
	return light > 0.197 ? DARK_INK : '#ffffff';
}
const CASING = '#06142a';

/* ---------- Items ---------- */

export interface Style {
	project: Project;
	/** Path data of the icons on a 24-pixel grid. */
	icons?: Partial<Record<SymbolId, string>>;
	measure?: Measure;
	locale: string;
	/** Size of signs and texts; 1 is the usual one. */
	k?: number;
	/** Shows what only matters while working, such as check marks. */
	working?: boolean;
	/** The part that can be seen; the labels of points in it stay inside where they can. */
	within?: Box;
}

/** Radius a symbol takes up. */
const RADIUS: Partial<Record<SymbolId, number>> = { dot: 7, ring: 20, burst: 17 };
export const symbolRadius = (symbol: SymbolId) => RADIUS[symbol] ?? 16;

function symbolMarks(item: Item, [x, y]: Dot, k: number, icons: Style['icons']): Mark[] {
	const { symbol, colour } = item;
	const r = symbolRadius(symbol) * k;
	const dash: [number, number] | undefined = item.dashed ? [5 * k, 4 * k] : undefined;
	if (symbol === 'ring')
		return [
			{ kind: 'path', d: circlePath(x, y, r), stroke: CASING, width: 7 * k, opacity: 0.55 },
			{ kind: 'path', d: circlePath(x, y, r), stroke: colour, width: 4 * k, dash }
		];
	if (symbol === 'burst')
		return [
			{ kind: 'path', d: star(x, y, r, r * 0.55, 9), fill: colour, stroke: CASING, width: 2 * k },
			{ kind: 'path', d: star(x, y, r * 0.52, r * 0.28, 9), fill: '#ffffff', opacity: 0.85 }
		];
	const disc: Mark[] = [
		{ kind: 'path', d: circlePath(x, y, r + 1.5 * k), fill: CASING, opacity: 0.5 },
		{ kind: 'path', d: circlePath(x, y, r), fill: colour, stroke: '#ffffff', width: 2 * k, dash }
	];
	const icon = icons?.[symbol];
	if (!icon) return disc;
	const scale = (r * 1.24) / 24;
	return [
		...disc,
		{
			kind: 'path',
			d: icon,
			stroke: inkOn(colour),
			width: 2.1,
			at: { x: x - 12 * scale, y: y - 12 * scale, scale }
		}
	];
}

const overlap = (a: Box, b: Box) =>
	Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
	Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

const around = ([x, y]: Dot, r: number): Box => ({ x: x - r, y: y - r, w: 2 * r, h: 2 * r });

/** The spot on a course that lies closest to a place. */
function closest(course: Dot[], [x, y]: Dot): Dot {
	let best = course[0];
	let least = Infinity;
	for (let i = 1; i < course.length; i++) {
		const [ax, ay] = course[i - 1];
		const [wx, wy] = [course[i][0] - ax, course[i][1] - ay];
		const share = ((x - ax) * wx + (y - ay) * wy) / (wx * wx + wy * wy || 1);
		const spot: Dot = [
			ax + wx * Math.max(0, Math.min(1, share)),
			ay + wy * Math.max(0, Math.min(1, share))
		];
		const far = Math.hypot(spot[0] - x, spot[1] - y);
		if (far < least) [best, least] = [spot, far];
	}
	return best;
}

function encloses(outline: Dot[], [x, y]: Dot): boolean {
	let odd = false;
	for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
		const [ax, ay] = outline[i];
		const [bx, by] = outline[j];
		if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
	}
	return odd;
}

export function sizeText(item: Item, locale: string): string {
	const size = sizeOf(item);
	return item.kind === 'area' ? formatArea(size, locale) : formatDistance(size, locale);
}

/** The label's lines and how much room they need. */
function plateText(item: Item, measure: Measure, locale: string, k: number) {
	const room = 210 * k;
	const [title, text] = [14 * k, 12 * k];
	const lines = [
		...wrap(item.name.trim(), room, 3, (part) => measure(part, title, 700, 'text')).map((line) => ({
			line,
			size: title,
			weight: 700
		})),
		...wrap(item.note.trim(), room, 4, (part) => measure(part, text, 500, 'text')).map((line) => ({
			line,
			size: text,
			weight: 500
		}))
	];
	if (item.size && item.kind !== 'point')
		lines.push({ line: sizeText(item, locale), size: lines.length ? text : title, weight: 700 });
	if (!lines.length) return null;
	const width = Math.max(
		...lines.map(({ line, size, weight }) => measure(line, size, weight, 'text'))
	);
	const height = lines.reduce((sum, { size }) => sum + size * 1.3, 0);
	return { lines, w: width + 16 * k, h: height + 8 * k };
}

/**
 * Lays out all visible items. Areas and circles come first so that they never cover a
 * point; among equals the order of the list decides.
 */
export function drawItems(items: Item[], style: Style): Drawn[] {
	const { project, measure = roughMeasure, locale, k = 1, within } = style;
	const order = { area: 0, circle: 1, line: 2, arrow: 3, point: 4 };
	const sorted = items
		.filter((item) => !item.hidden)
		.map((item, i) => ({ item, i }))
		.sort((a, b) => order[a.item.kind] - order[b.item.kind] || a.i - b.i);

	const shapes = sorted.flatMap(({ item }) => {
		const course = item.kind === 'circle' ? ring(item.points[0], item.radius) : item.points;
		const dots = course.map(project);
		if (dots.some((dot) => dot === null)) return [];
		return [{ item, dots: dots as Dot[] }];
	});
	/** Everything a label should not cover. */
	const taken: Box[] = shapes
		.filter(({ item }) => item.kind === 'point')
		.map(({ item, dots }) => around(dots[0], symbolRadius(item.symbol) * k + 2));

	return shapes.map(({ item, dots }): Drawn => {
		const { colour } = item;
		const dash: [number, number] | undefined = item.dashed ? [10 * k, 7 * k] : undefined;
		const marks: Mark[] = [];
		let anchor: Dot = dots[0];
		let reach = 0;
		let hit: string;
		const outline = (d: string, width: number) =>
			marks.push(
				{ kind: 'path', d, stroke: CASING, width: width + 3 * k, opacity: 0.5 },
				{ kind: 'path', d, stroke: colour, width, dash }
			);
		if (item.kind === 'point') {
			reach = symbolRadius(item.symbol) * k + 3 * k;
			marks.push(...symbolMarks(item, anchor, k, style.icons));
			hit = circlePath(anchor[0], anchor[1], Math.max(reach, 14 * k));
		} else if (item.kind === 'line') {
			hit = polyline(dots);
			outline(hit, 4 * k);
			anchor = project(middleOf(item.points)) ?? dots[0];
		} else if (item.kind === 'arrow') {
			const shape = arrowShape(dots, k);
			hit = polyline(shape, true);
			marks.push({ kind: 'path', d: hit, fill: colour, stroke: CASING, width: 1.6 * k });
			const course = smooth(dots);
			anchor = course[Math.floor(course.length / 2)];
			if (course.length === 2)
				anchor = [(course[0][0] + course[1][0]) / 2, (course[0][1] + course[1][1]) / 2];
		} else {
			hit = polyline(dots, true);
			const fillOpacity = item.kind === 'area' ? 0.24 : 0.1;
			marks.push({ kind: 'path', d: hit, fill: colour, fillOpacity });
			outline(hit, (item.kind === 'area' ? 3 : 2.5) * k);
			anchor =
				item.kind === 'area'
					? centroid(dots)
					: (project(destination(item.points[0], item.radius, 0)) ?? dots[0]);
			if (item.kind === 'circle') {
				const middle = project(item.points[0]);
				if (middle) marks.push({ kind: 'path', d: circlePath(...middle, 2.5 * k), fill: colour });
			}
		}

		const text = plateText(item, measure, locale, k);
		let plate: Box | null = null;
		if (text) {
			const { w, h } = text;
			const at = (x: number, y: number): Box => ({ x: anchor[0] + x, y: anchor[1] + y, w, h });
			const over = ([x, y]: Dot): Box => ({ x: x - w / 2, y: y - h / 2, w, h });
			if (item.label) plate = at(item.label[0] * k - w / 2, item.label[1] * k - h / 2);
			else {
				const gap = reach + 4 * k;
				const sides =
					item.kind === 'point'
						? [at(gap, -h / 2), at(-gap - w, -h / 2), at(-w / 2, -gap - h), at(-w / 2, gap)]
						: item.kind === 'circle'
							? [anchor, ...[2, 1, 3].map((side) => dots[(side * dots.length) / 4])].map(over)
							: item.kind === 'line'
								? [anchor, ...[1 / 3, 2 / 3].map((part) => project(middleOf(item.points, part)))]
										.filter((spot) => spot !== null)
										.map(over)
								: [over(anchor)];
				// The sign of a point that is out of sight stays there with it.
				const inside = within && (item.kind !== 'point' || overlap(around(anchor, 1), within) > 0);
				// Whole pixels, so that among equals the first side wins.
				const cost = sides.map((side) =>
					Math.round(
						taken.reduce(
							(sum, box) => sum + overlap(side, box),
							inside ? w * h - overlap(side, within) : 0
						)
					)
				);
				plate = sides[cost.indexOf(Math.min(...cost))];
			}
			taken.push(plate);
			// A label that was moved away stays connected with its place.
			const centre: Dot = [plate.x + w / 2, plate.y + h / 2];
			const closed = item.kind === 'circle' || item.kind === 'area';
			const foot =
				item.kind === 'point' || item.kind === 'arrow'
					? anchor
					: closest(closed ? [...dots, dots[0]] : dots, centre);
			const edge: Dot = [
				Math.max(plate.x, Math.min(foot[0], plate.x + w)),
				Math.max(plate.y, Math.min(foot[1], plate.y + h))
			];
			const away = Math.hypot(edge[0] - foot[0], edge[1] - foot[1]);
			if (item.label && away > reach + 6 * k && !(closed && encloses(dots, centre))) {
				const from: Dot = [
					foot[0] + ((edge[0] - foot[0]) / away) * reach,
					foot[1] + ((edge[1] - foot[1]) / away) * reach
				];
				const d = polyline([from, edge]);
				marks.push(
					{ kind: 'path', d, stroke: CASING, width: 5 * k, opacity: 0.5 },
					{ kind: 'path', d, stroke: colour, width: 2.5 * k }
				);
			}
			const ink = inkOn(colour);
			marks.push({
				kind: 'path',
				d: boxPath(plate, 5 * k),
				fill: colour,
				stroke: CASING,
				width: 1.2 * k
			});
			let y = plate.y + 4 * k;
			for (const { line, size, weight } of text.lines) {
				marks.push({
					kind: 'text',
					x: plate.x + 8 * k,
					y: y + size,
					text: line,
					size,
					weight,
					fill: ink,
					family: 'text'
				});
				y += size * 1.3;
			}
		}
		if (style.working && item.done) {
			const [x, y] =
				item.kind === 'point' ? [anchor[0] + reach * 0.75, anchor[1] - reach * 0.75] : anchor;
			marks.push(
				{
					kind: 'path',
					d: circlePath(x, y, 8 * k),
					fill: '#27c46b',
					stroke: '#ffffff',
					width: 1.5
				},
				{
					kind: 'path',
					d: `M${n(x - 3.4)} ${n(y + 0.2)}l2.4 2.6l4.6 -5.2`,
					stroke: '#ffffff',
					width: 2
				}
			);
		}
		return { item, marks, plate, anchor, hit, thin: item.kind === 'line' };
	});
}

/** Lucide's icons consist of several basic shapes; this makes one path of them. */
export function iconPath(svg: string): string {
	const parts: string[] = [];
	for (const [, tag, rest] of svg.matchAll(
		/<(path|circle|ellipse|rect|line|polyline|polygon)\s([^>]*)/g
	)) {
		const get = (name: string) => new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(rest)?.[1];
		const number = (name: string) => Number(get(name) ?? 0);
		if (tag === 'path') parts.push(get('d') ?? '');
		else if (tag === 'circle') parts.push(circlePath(number('cx'), number('cy'), number('r')));
		else if (tag === 'ellipse') {
			const [cx, cy, rx, ry] = ['cx', 'cy', 'rx', 'ry'].map(number);
			parts.push(`M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`);
		} else if (tag === 'rect') {
			const box = { x: number('x'), y: number('y'), w: number('width'), h: number('height') };
			parts.push(boxPath(box, number('rx') || number('ry')));
		} else if (tag === 'line')
			parts.push(`M${number('x1')} ${number('y1')}L${number('x2')} ${number('y2')}`);
		else {
			const values = (get('points') ?? '')
				.trim()
				.split(/[\s,]+/)
				.map(Number);
			const dots = values.flatMap((x, i): Dot[] => (i % 2 ? [] : [[x, values[i + 1]]]));
			parts.push(polyline(dots, tag === 'polygon'));
		}
	}
	// A path may start with a small "m", which would continue from the shape before it.
	return parts.map((d) => (/^\s*m/.test(d) ? `M0 0${d}` : d)).join('');
}
