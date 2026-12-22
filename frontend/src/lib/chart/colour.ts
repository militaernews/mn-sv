/**
 * Colours of the exported picture. The sets are checked on the picture's navy background:
 * neighbours stay apart for readers with red-green colour blindness as well, and every
 * colour stands out from the background. The order is part of that check, so colours are
 * handed out in this order and never start over.
 */

/** Fixed colours of the picture, the same in both site themes. */
export const PICTURE = {
	background: '#06142a',
	raised: '#0d2648',
	line: '#1c3a63',
	ink: '#eef7ff',
	muted: '#a9bdcf',
	axis: '#c9dceb'
} as const;

export const PALETTES = {
	clear: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
	losses: ['#e5484d', '#d98a1f', '#338ced', '#e24d8b', '#0aac23', '#9887ef', '#00a888'],
	sides: ['#338ced', '#eb6263', '#9887ef', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23'],
	steps: ['#cfe6fd', '#8cc1f7', '#4f9bea', '#2f6fb5']
} as const satisfies Record<string, readonly string[]>;
export type PaletteId = keyof typeof PALETTES;

/** For series past the end of the set and for "Other". */
export const MUTED_SERIES = '#8c9db0';

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => [
	parseInt(hex.slice(1, 3), 16),
	parseInt(hex.slice(3, 5), 16),
	parseInt(hex.slice(5, 7), 16)
];
export const toLinear = (hex: string) =>
	toRgb(hex).map((channel) => {
		const value = channel / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	}) as Rgb;

export const luminance = (hex: string) => {
	const [r, g, b] = toLinear(hex);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast between two colours, 1 to 21. */
export function contrast(a: string, b: string): number {
	const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (high + 0.05) / (low + 0.05);
}

/** Does a colour stand out from the picture's background? */
export const readable = (hex: string) => contrast(hex, PICTURE.background) >= 3;

/** Dark or light text, whichever reads better on a fill. */
export const inkOn = (fill: string) =>
	contrast(fill, PICTURE.background) >= contrast(fill, '#ffffff') ? PICTURE.background : '#ffffff';

export function mix(from: string, to: string, share: number): string {
	const [a, b] = [toRgb(from), toRgb(to)];
	return `#${a
		.map((channel, i) => Math.round(channel + (b[i] - channel) * share))
		.map((channel) => channel.toString(16).padStart(2, '0'))
		.join('')}`;
}

/** One hue from "close to the background" to bright, for the cells of a heatmap. */
export const heat = (color: string, share: number) =>
	share <= 0.6
		? mix(PICTURE.raised, color, 0.15 + (share / 0.6) * 0.85)
		: mix(color, '#ffffff', ((share - 0.6) / 0.4) * 0.55);

/** Linear RGB to OKLab: distances in it are close to what the eye sees. */
export function toLab([r, g, b]: Rgb): Rgb {
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
	];
}

/** How the two common forms of red-green colour blindness see a colour (Machado et al. 2009). */
const SIGHT = [
	[
		[0.152286, 1.052583, -0.204868],
		[0.114503, 0.786281, 0.099216],
		[-0.003882, -0.048116, 1.051998]
	],
	[
		[0.367322, 0.860646, -0.227968],
		[0.280085, 0.672501, 0.047413],
		[-0.01182, 0.04294, 0.968881]
	]
];

const seenAs = (color: Rgb, sight: number[][]) =>
	sight.map((row) =>
		Math.min(1, Math.max(0, row[0] * color[0] + row[1] * color[1] + row[2] * color[2]))
	) as Rgb;

const apart = (a: Rgb, b: Rgb) => {
	const [x, y] = [toLab(a), toLab(b)];
	return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

/** Too close to tell apart, for anyone or for colour-blind readers. */
export function alike(a: string, b: string): boolean {
	const [x, y] = [toLinear(a), toLinear(b)];
	return apart(x, y) < 12 || SIGHT.some((sight) => apart(seenAs(x, sight), seenAs(y, sight)) < 6);
}
