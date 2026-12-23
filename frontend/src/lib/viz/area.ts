/** The part of a picture that is searched, in fractions of its width and height. */
export interface Area {
	x: number;
	y: number;
	w: number;
	h: number;
}

export const WHOLE: Area = { x: 0, y: 0, w: 1, h: 1 };
/** Smaller cut-outs show too little to recognise anything. */
const LEAST = 0.08;
/** How far one press of an arrow key goes. */
const STEP = 0.02;

/** Where an area is held: a side, a corner, or anywhere inside to move it. */
export const GRIPS = ['n', 'e', 's', 'w', 'nw', 'ne', 'sw', 'se'] as const;
export type Grip = 'move' | (typeof GRIPS)[number];

const clamp = (value: number, least: number, most: number) =>
	Math.min(Math.max(value, least), most);

export function dragged(area: Area, grip: Grip, dx: number, dy: number): Area {
	if (grip === 'move') {
		return {
			...area,
			x: clamp(area.x + dx, 0, 1 - area.w),
			y: clamp(area.y + dy, 0, 1 - area.h)
		};
	}
	let [left, top, right, bottom] = [area.x, area.y, area.x + area.w, area.y + area.h];
	if (grip.includes('w')) left = clamp(left + dx, 0, right - LEAST);
	if (grip.includes('e')) right = clamp(right + dx, left + LEAST, 1);
	if (grip.includes('n')) top = clamp(top + dy, 0, bottom - LEAST);
	if (grip.includes('s')) bottom = clamp(bottom + dy, top + LEAST, 1);
	return { x: left, y: top, w: right - left, h: bottom - top };
}

/** A new area from one point to another. Something as small as a tap means the whole picture. */
export function between(ax: number, ay: number, bx: number, by: number): Area {
	const [left, right] = [ax, bx].map((at) => clamp(at, 0, 1)).toSorted((a, b) => a - b);
	const [top, bottom] = [ay, by].map((at) => clamp(at, 0, 1)).toSorted((a, b) => a - b);
	if (right - left < LEAST || bottom - top < LEAST) return WHOLE;
	return { x: left, y: top, w: right - left, h: bottom - top };
}

const WAYS: Record<string, [number, number]> = {
	ArrowLeft: [-STEP, 0],
	ArrowRight: [STEP, 0],
	ArrowUp: [0, -STEP],
	ArrowDown: [0, STEP]
};

/** Arrow keys move the area, or its lower right corner to change the size. Null for others. */
export function keyed(area: Area, key: string, resize: boolean): Area | null {
	const way = WAYS[key];
	return way ? dragged(area, resize ? 'se' : 'move', ...way) : null;
}

export const isWhole = (area: Area): boolean => area.w > 0.995 && area.h > 0.995;

/** The area on a picture of this size: whole pixels, at least one. */
export function pixels(area: Area, width: number, height: number) {
	const x = Math.min(Math.round(area.x * width), width - 1);
	const y = Math.min(Math.round(area.y * height), height - 1);
	return {
		x,
		y,
		w: clamp(Math.round(area.w * width), 1, width - x),
		h: clamp(Math.round(area.h * height), 1, height - y)
	};
}

/** Whether two areas are the same to the eye. */
export const equal = (a: Area, b: Area): boolean =>
	(['x', 'y', 'w', 'h'] as const).every((side) => Math.abs(a[side] - b[side]) < 0.002);
