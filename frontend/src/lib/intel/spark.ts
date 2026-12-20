/** Geometry for the small activity sparkline on the Intel dashboard. */

export interface Sparkline {
	/** Path along the values. */
	line: string;
	/** The same path closed against the baseline, for the fill. */
	area: string;
	/** Where the newest value sits. */
	last: { x: number; y: number };
	/** Highest value in the series. */
	peak: number;
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Straight-segment sparkline of non-negative values in a `width` × `height` box.
 * Negative or broken values count as zero, so the line never leaves the box.
 */
export function sparkline(values: number[], width = 120, height = 32, pad = 2): Sparkline {
	const clean = values.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
	const peak = Math.max(0, ...clean);
	const innerWidth = Math.max(0, width - pad * 2);
	const innerHeight = Math.max(0, height - pad * 2);
	const step = clean.length > 1 ? innerWidth / (clean.length - 1) : 0;
	const base = pad + innerHeight;
	const points = clean.map((value, index) => [
		pad + index * step,
		peak > 0 ? base - (value / peak) * innerHeight : base
	]);
	const line = points
		.map(([x, y], index) => `${index ? 'L' : 'M'}${round(x)} ${round(y)}`)
		.join(' ');
	const last = points.at(-1);
	const area =
		points.length > 0
			? `${line} L${round(points.at(-1)![0])} ${round(base)} L${round(points[0][0])} ${round(base)} Z`
			: '';
	return {
		line,
		area,
		last: last ? { x: last[0], y: last[1] } : { x: pad, y: base },
		peak
	};
}
