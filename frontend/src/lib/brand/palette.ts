/** The colours of the brand, the ways to write them down, and pairs that read well together. */
import { contrast, mix, toLab, toLinear } from '../chart/colour.js';
import { WORDMARK_COLOURS } from '../brandWatermark.js';
import { m } from '../paraglide/messages.js';

export type Theme = 'dark' | 'light';

export interface BrandColour {
	name: () => string;
	/** What it is used for. */
	use: () => string;
	/** The custom property that holds it in both themes. */
	token: string;
	dark: string;
	light: string;
}

/** The colours of the site as `app.css` sets them; a test compares the two. */
export const SITE_COLOURS: readonly BrandColour[] = [
	{
		name: m.brandColourPage,
		use: m.brandColourPageUse,
		token: '--bg',
		dark: '#06142a',
		light: '#eef5fb'
	},
	{
		name: m.brandColourSurface,
		use: m.brandColourSurfaceUse,
		token: '--bg-2',
		dark: '#0a1f3d',
		light: '#dfeaf5'
	},
	{
		name: m.brandColourCard,
		use: m.brandColourCardUse,
		token: '--card',
		dark: '#0d2648',
		light: '#ffffff'
	},
	{
		name: m.brandColourLine,
		use: m.brandColourLineUse,
		token: '--line',
		dark: '#1c3a63',
		light: '#c9d9ea'
	},
	{
		name: m.brandColourText,
		use: m.brandColourTextUse,
		token: '--ink',
		dark: '#e6f6ff',
		light: '#0b1d33'
	},
	{
		name: m.brandColourMuted,
		use: m.brandColourMutedUse,
		token: '--muted',
		dark: '#9fb6c9',
		light: '#4a5d73'
	},
	{
		name: m.brandColourStrong,
		use: m.brandColourStrongUse,
		token: '--strong',
		dark: '#9be7ff',
		light: '#0c3a6b'
	},
	{
		name: m.brandColourAccent,
		use: m.brandColourAccentUse,
		token: '--accent',
		dark: '#2ec5ff',
		light: '#0974ad'
	},
	{
		name: m.brandColourOnAccent,
		use: m.brandColourOnAccentUse,
		token: '--accent-ink',
		dark: '#04152b',
		light: '#ffffff'
	}
];

/** Every colour of the brand once, those of the wordmarks included. */
export const BRAND_HEXES: readonly string[] = [
	...new Set([
		...SITE_COLOURS.flatMap(({ dark, light }) => [dark, light]),
		...Object.values(WORDMARK_COLOURS).flat()
	])
];

export const COLOUR_FORMATS = ['hex', 'rgb', 'hsl', 'oklch', 'css'] as const;
export type ColourFormat = (typeof COLOUR_FORMATS)[number];

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const short = (value: number, digits: number) => String(Number(value.toFixed(digits)));

function hsl(hex: string): string {
	const [r, g, b] = channels(hex).map((channel) => channel / 255);
	const high = Math.max(r, g, b);
	const span = high - Math.min(r, g, b);
	const light = high - span / 2;
	const strength = span ? span / (1 - Math.abs(2 * light - 1)) : 0;
	const turn = !span
		? 0
		: high === r
			? ((g - b) / span + 6) % 6
			: high === g
				? (b - r) / span + 2
				: (r - g) / span + 4;
	return `hsl(${Math.round(turn * 60) % 360} ${Math.round(strength * 100)}% ${Math.round(light * 100)}%)`;
}

function oklch(hex: string): string {
	const [light, a, b] = toLab(toLinear(hex));
	const strength = Math.hypot(a, b);
	// A grey has no hue; what is left over comes from rounding.
	const hue = strength < 0.002 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
	return `oklch(${short(light, 3)} ${short(strength < 0.002 ? 0 : strength, 3)} ${short(hue, 1)})`;
}

/** A colour the way it is pasted elsewhere. `token` is only known for the site's own colours. */
export function written(hex: string, format: ColourFormat, token?: string): string {
	if (format === 'rgb') return `rgb(${channels(hex).join(' ')})`;
	if (format === 'hsl') return hsl(hex);
	if (format === 'oklch') return oklch(hex);
	return format === 'css' && token ? `var(${token})` : hex;
}

/** "2EC5FF", "#fff" and "rgb(46, 197, 255)" become "#2ec5ff"-style colours; null for the rest. */
export function parseColour(text: string): string | null {
	const value = text.trim().toLowerCase();
	const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(value)?.[1];
	if (hex) return `#${hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex}`;
	const parts = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/][^)]*)?\)$/.exec(
		value
	);
	const numbers = parts?.slice(1).map(Number);
	if (!numbers || numbers.some((number) => number > 255)) return null;
	return `#${numbers.map((number) => number.toString(16).padStart(2, '0')).join('')}`;
}

/** What WCAG asks for: normal text, large text and the parts of controls. */
export const ENOUGH = { text: 4.5, large: 3, textBest: 7, largeBest: 4.5 } as const;

const distance = (a: string, b: string) => {
	const [x, y] = [toLab(toLinear(a)), toLab(toLinear(b))];
	return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

/** Colours of the brand that can be read on a background, the most similar ones first. */
export const brandColoursOn = (ground: string, like: string, limit: number = ENOUGH.text) =>
	BRAND_HEXES.filter((hex) => hex !== like && contrast(hex, ground) >= limit).toSorted(
		(a, b) => distance(a, like) - distance(b, like)
	);

/** The same colour, only as much darker or lighter as the limit needs. Null when it is reached
 *  already or cannot be reached. */
export function adjusted(
	colour: string,
	ground: string,
	limit: number = ENOUGH.text
): string | null {
	if (contrast(colour, ground) >= limit) return null;
	const found = ['#000000', '#ffffff'].flatMap((end) => {
		for (let share = 0.02; share <= 1; share += 0.02) {
			const next = mix(colour, end, share);
			if (contrast(next, ground) >= limit) return [{ next, share }];
		}
		return [];
	});
	return found.toSorted((a, b) => a.share - b.share)[0]?.next ?? null;
}

/** A contrast in the reader's number format. Cut off, not rounded: 4.49 is not yet 4.5. */
export const asRatio = (value: number, locale: string) =>
	new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
		Math.floor(value * 10 + 1e-6) / 10
	);
