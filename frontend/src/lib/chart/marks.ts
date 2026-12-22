/**
 * The picture as a list of plain shapes. The page shows them as SVG, the export paints the
 * same list onto a canvas, and moving from one list to the next gives the animations, so
 * all outputs stay in step. Unit-tested in `tests/frontend/chartScene.test.ts`.
 */
import { mix } from './colour.js';

export type Point = [number, number];
export type Family = 'title' | 'text';

export const FONTS: Record<Family, string> = {
	title: "'HP Simplified', 'Noto Sans', sans-serif",
	text: "'Noto Sans', 'HP Simplified', sans-serif"
};

interface Base {
	id: string;
	opacity: number;
	/** When the shape joins the opening animation, 0 (first) to 1 (last). */
	delay: number;
}

/** A bar, a column, a cell or a swatch. */
export interface BarMark extends Base {
	kind: 'bar';
	x: number;
	y: number;
	w: number;
	h: number;
	radius: number;
	/** The side with rounded corners; the opposite side stands on the axis. */
	end: 'right' | 'left' | 'top' | 'bottom' | 'all' | 'none';
	fill: string;
	/** Grows out of this position on that axis; null fades in. */
	origin: { axis: 'x' | 'y'; at: number } | null;
}

export interface LineMark extends Base {
	kind: 'line';
	points: Point[];
	stroke: string;
	width: number;
	/** Drawn from left to right up to this share. */
	reveal: number;
	fades?: boolean;
}

export interface AreaMark extends Base {
	kind: 'area';
	upper: Point[];
	lower: Point[];
	fill: string;
	reveal: number;
}

export interface DotMark extends Base {
	kind: 'dot';
	x: number;
	y: number;
	r: number;
	fill: string;
	/** Colour and width of the gap around the dot. */
	ring: string;
	ringWidth: number;
}

export interface SliceMark extends Base {
	kind: 'slice';
	cx: number;
	cy: number;
	inner: number;
	outer: number;
	/** Angles in radians, clockwise from the top. */
	start: number;
	end: number;
	fill: string;
}

export interface TextMark extends Base {
	kind: 'text';
	x: number;
	/** Baseline. */
	y: number;
	text: string;
	size: number;
	weight: number;
	family: Family;
	fill: string;
	anchor: 'start' | 'middle' | 'end';
	/** Degrees around (x, y). */
	rotate: number;
}

export type Mark = BarMark | LineMark | AreaMark | DotMark | SliceMark | TextMark;

const round = (value: number) => Math.round(value * 100) / 100;
const at = ([x, y]: Point) => `${round(x)} ${round(y)}`;

/** The part of a left-to-right line up to `share` of its width. */
export function cut(points: Point[], share: number): Point[] {
	if (share >= 1 || points.length < 2) return points;
	const first = points[0][0];
	const end = first + (points[points.length - 1][0] - first) * Math.max(0, share);
	const kept: Point[] = [];
	for (let i = 0; i < points.length; i++) {
		const [x, y] = points[i];
		if (x <= end) {
			kept.push([x, y]);
			continue;
		}
		const [px, py] = points[i - 1];
		const part = x === px ? 1 : (end - px) / (x - px);
		kept.push([end, py + (y - py) * part]);
		break;
	}
	return kept;
}

function barPath({ x, y, w, h, radius, end }: BarMark): string {
	const [width, height] = [Math.max(0, w), Math.max(0, h)];
	const sideways = end === 'left' || end === 'right';
	const r = Math.max(
		0,
		Math.min(
			radius,
			sideways || end === 'top' || end === 'bottom'
				? sideways
					? Math.min(width, height / 2)
					: Math.min(height, width / 2)
				: Math.min(width, height) / 2
		)
	);
	const corner = (on: boolean) => (on && end !== 'none' ? r : 0);
	const tl = corner(end === 'all' || end === 'left' || end === 'top');
	const tr = corner(end === 'all' || end === 'right' || end === 'top');
	const br = corner(end === 'all' || end === 'right' || end === 'bottom');
	const bl = corner(end === 'all' || end === 'left' || end === 'bottom');
	const arc = (size: number, to: Point) =>
		size ? `A${round(size)} ${round(size)} 0 0 1 ${at(to)}` : '';
	return [
		`M${at([x + tl, y])}`,
		`H${round(x + width - tr)}`,
		arc(tr, [x + width, y + tr]),
		`V${round(y + height - br)}`,
		arc(br, [x + width - br, y + height]),
		`H${round(x + bl)}`,
		arc(bl, [x, y + height - bl]),
		`V${round(y + tl)}`,
		arc(tl, [x + tl, y]),
		'Z'
	].join('');
}

function slicePath({ cx, cy, inner, outer, start, end }: SliceMark): string {
	// A full ring cannot be one arc: it would start where it ends.
	const stop = Math.min(end, start + Math.PI * 2 - 0.0001);
	if (stop <= start) return '';
	const large = stop - start > Math.PI ? 1 : 0;
	const point = (radius: number, angle: number) =>
		at([cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)]);
	return [
		`M${point(outer, start)}`,
		`A${round(outer)} ${round(outer)} 0 ${large} 1 ${point(outer, stop)}`,
		`L${point(inner, stop)}`,
		inner > 0 ? `A${round(inner)} ${round(inner)} 0 ${large} 0 ${point(inner, start)}` : '',
		'Z'
	].join('');
}

/** The outline of a shape as SVG path data; a canvas reads the same text. */
export function pathOf(mark: Exclude<Mark, TextMark>): string {
	switch (mark.kind) {
		case 'bar':
			return barPath(mark);
		case 'line': {
			const points = cut(mark.points, mark.reveal);
			return points.length > 1 ? `M${points.map(at).join('L')}` : '';
		}
		case 'area': {
			const upper = cut(mark.upper, mark.reveal);
			const lower = cut(mark.lower, mark.reveal);
			return upper.length > 1 ? `M${[...upper, ...lower.reverse()].map(at).join('L')}Z` : '';
		}
		case 'dot': {
			const r = round(Math.max(0, mark.r));
			const [x, y] = [round(mark.x), round(mark.y)];
			return r ? `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z` : '';
		}
		case 'slice':
			return slicePath(mark);
	}
}

/** The shape before it has entered the picture. */
export function collapsed(mark: Mark): Mark {
	switch (mark.kind) {
		case 'bar':
			if (!mark.origin) return { ...mark, opacity: 0 };
			return mark.origin.axis === 'x'
				? { ...mark, x: mark.origin.at, w: 0 }
				: { ...mark, y: mark.origin.at, h: 0 };
		case 'line':
			return mark.fades ? { ...mark, opacity: 0 } : { ...mark, reveal: 0 };
		case 'area':
			return { ...mark, reveal: 0 };
		case 'dot':
			return { ...mark, r: 0, ringWidth: 0 };
		case 'slice':
			return { ...mark, start: 0, end: 0 };
		case 'text':
			return { ...mark, opacity: 0 };
	}
}

const between = (from: number, to: number, t: number) => from + (to - from) * t;
const between2 = (from: Point[], to: Point[], t: number): Point[] =>
	from.length === to.length
		? to.map(([x, y], i) => [between(from[i][0], x, t), between(from[i][1], y, t)])
		: to;
const HEX = /^#[0-9a-f]{6}$/i;
const shade = (from: string, to: string, t: number) =>
	from === to || !HEX.test(from) || !HEX.test(to) ? to : mix(from, to, t);

function step(from: Mark, to: Mark, t: number): Mark {
	if (t >= 1) return to;
	const n = (a: number, b: number) => between(a, b, t);
	const opacity = n(from.opacity, to.opacity);
	if (from.kind === 'bar' && to.kind === 'bar')
		return {
			...to,
			opacity,
			x: n(from.x, to.x),
			y: n(from.y, to.y),
			w: n(from.w, to.w),
			h: n(from.h, to.h),
			fill: shade(from.fill, to.fill, t)
		};
	if (from.kind === 'line' && to.kind === 'line')
		return {
			...to,
			opacity,
			points: between2(from.points, to.points, t),
			reveal: n(from.reveal, to.reveal),
			stroke: shade(from.stroke, to.stroke, t),
			width: n(from.width, to.width)
		};
	if (from.kind === 'area' && to.kind === 'area')
		return {
			...to,
			opacity,
			upper: between2(from.upper, to.upper, t),
			lower: between2(from.lower, to.lower, t),
			reveal: n(from.reveal, to.reveal),
			fill: shade(from.fill, to.fill, t)
		};
	if (from.kind === 'dot' && to.kind === 'dot')
		return {
			...to,
			opacity,
			x: n(from.x, to.x),
			y: n(from.y, to.y),
			r: n(from.r, to.r),
			ringWidth: n(from.ringWidth, to.ringWidth),
			fill: shade(from.fill, to.fill, t)
		};
	if (from.kind === 'slice' && to.kind === 'slice')
		return {
			...to,
			opacity,
			cx: n(from.cx, to.cx),
			cy: n(from.cy, to.cy),
			inner: n(from.inner, to.inner),
			outer: n(from.outer, to.outer),
			start: n(from.start, to.start),
			end: n(from.end, to.end),
			fill: shade(from.fill, to.fill, t)
		};
	if (from.kind === 'text' && to.kind === 'text')
		return {
			...to,
			opacity,
			x: n(from.x, to.x),
			y: n(from.y, to.y),
			size: n(from.size, to.size),
			fill: shade(from.fill, to.fill, t)
		};
	return to;
}

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/**
 * The picture on its way from one list of shapes to the next, `t` from 0 to 1. Shapes with
 * the same id and kind move; new ones grow out of the axis; gone ones fade away first.
 * With `from` null every shape enters, one after the other.
 */
export function morph(from: Mark[] | null, to: Mark[], t: number): Mark[] {
	if (t >= 1) return to;
	if (!from) {
		// The last shape still gets 55 % of the time for its own movement.
		return to.map((mark) => step(collapsed(mark), mark, ease((t - mark.delay * 0.45) / 0.55)));
	}
	const key = (mark: Mark) => `${mark.kind} ${mark.id}`;
	const before = new Map(from.map((mark) => [key(mark), mark]));
	const now = ease(t);
	const moved = to.map((mark) => {
		const old = before.get(key(mark));
		before.delete(key(mark));
		return step(old ?? collapsed(mark), mark, now);
	});
	const gone = t < 0.4 ? [...before.values()] : [];
	return [...gone.map((mark) => ({ ...mark, opacity: mark.opacity * (1 - t / 0.4) })), ...moved];
}
