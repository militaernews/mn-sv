/** Where the network map looks: the point of the layout in the middle of the picture and how
 * many pixels one unit of the layout takes. Pure, so it can be tested without a browser. */

export interface Camera {
	x: number;
	y: number;
	/** Pixels per layout unit. */
	k: number;
}

export interface Size {
	w: number;
	h: number;
}

export interface Area extends Size {
	x: number;
	y: number;
}

/** Pixels at each side of the picture that something else covers. */
export interface Covered {
	top: number;
	right: number;
	bottom: number;
	left: number;
}

export const NOTHING: Covered = { top: 0, right: 0, bottom: 0, left: 0 };

/** Shows all of `area` in the part of the picture that is free, at most `most` times enlarged. */
export function frame(area: Area, size: Size, covered = NOTHING, most = Infinity): Camera {
	const w = Math.max(1, size.w - covered.left - covered.right);
	const h = Math.max(1, size.h - covered.top - covered.bottom);
	const k = Math.min(most, w / Math.max(1, area.w), h / Math.max(1, area.h));
	return {
		x: area.x + area.w / 2 + (covered.right - covered.left) / 2 / k,
		y: area.y + area.h / 2 + (covered.bottom - covered.top) / 2 / k,
		k
	};
}

/** The box around some circles, with `pad` units of air. */
export function areaOf(circles: { x: number; y: number; r: number }[], pad = 0): Area | null {
	if (!circles.length) return null;
	const left = Math.min(...circles.map(({ x, r }) => x - r)) - pad;
	const top = Math.min(...circles.map(({ y, r }) => y - r)) - pad;
	const right = Math.max(...circles.map(({ x, r }) => x + r)) + pad;
	const bottom = Math.max(...circles.map(({ y, r }) => y + r)) + pad;
	return { x: left, y: top, w: right - left, h: bottom - top };
}

/** The layout point at a pixel of the picture. */
export function toLayout(camera: Camera, size: Size, px: number, py: number) {
	return {
		x: camera.x + (px - size.w / 2) / camera.k,
		y: camera.y + (py - size.h / 2) / camera.k
	};
}

/** The pixel a layout point is drawn at. */
export function toPixels(camera: Camera, size: Size, x: number, y: number) {
	return {
		x: (x - camera.x) * camera.k + size.w / 2,
		y: (y - camera.y) * camera.k + size.h / 2
	};
}

/** Changes the scale to `k`; what lies under the pixel stays there. */
export function zoomAt(camera: Camera, k: number, px: number, py: number, size: Size): Camera {
	const { x, y } = toLayout(camera, size, px, py);
	return { x: x - (px - size.w / 2) / k, y: y - (py - size.h / 2) / k, k };
}

/** The visible part of the layout, as an SVG `viewBox`. */
export function viewBox(camera: Camera, size: Size): string {
	const w = size.w / camera.k;
	const h = size.h / camera.k;
	return [camera.x - w / 2, camera.y - h / 2, w, h].map((n) => Math.round(n * 100) / 100).join(' ');
}

/** Keeps the middle of the picture on the layout, so the map cannot get lost. */
export function within(camera: Camera, bounds: Area, least: number, most: number): Camera {
	const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
	return {
		x: clamp(camera.x, bounds.x, bounds.x + bounds.w),
		y: clamp(camera.y, bounds.y, bounds.y + bounds.h),
		k: clamp(camera.k, least, most)
	};
}

export interface Flight {
	/** Milliseconds. */
	duration: number;
	/** The camera at a share (0 to 1) of the way. */
	at: (t: number) => Camera;
}

/** The way from one view to another that is easiest to follow: it backs off a little while it
 * travels far and comes closer again at the end (van Wijk and Nuij, "Smooth and efficient
 * zooming and panning"). */
export function flight(from: Camera, to: Camera, size: Size): Flight {
	const RHO = Math.SQRT2;
	const w0 = size.w / from.k;
	const w1 = size.w / to.k;
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const d = Math.hypot(dx, dy);
	let length: number;
	let at: (t: number) => Camera;
	if (d < 1e-3) {
		length = Math.log(w1 / w0) / RHO;
		at = (t) => ({
			x: from.x + t * dx,
			y: from.y + t * dy,
			k: size.w / (w0 * Math.exp(RHO * t * length))
		});
	} else {
		const b = (w: number, sign: number) => (w1 * w1 - w0 * w0 + sign * 4 * d * d) / (2 * w * 2 * d);
		const r = (value: number) => Math.log(Math.sqrt(value * value + 1) - value);
		const r0 = r(b(w0, 1));
		length = (r(b(w1, -1)) - r0) / RHO;
		at = (t) => {
			const s = RHO * t * length + r0;
			const u = (w0 / (2 * d)) * (Math.cosh(r0) * Math.tanh(s) - Math.sinh(r0));
			return {
				x: from.x + u * dx,
				y: from.y + u * dy,
				k: (size.w * Math.cosh(s)) / (w0 * Math.cosh(r0))
			};
		};
	}
	return {
		duration: Math.min(900, Math.max(220, Math.abs(length) * 520)),
		// The ends are exact, whatever the arithmetic leaves behind.
		at: (t) => (t <= 0 ? from : t >= 1 ? to : at(t))
	};
}
