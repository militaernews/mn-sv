/** What a logo stands on, and which one can be read there. */
import { luminance } from '../chart/colour.js';
import { WORDMARK_COLOURS } from '../brandWatermark.js';

/** How dark and how light a background is: equal for one colour, apart for a photo. */
export interface Span {
	low: number;
	high: number;
}

export const spanOf = (hex: string): Span => {
	const light = luminance(hex);
	return { low: light, high: light };
};

/** The span of a part of a picture. A few stray pixels do not decide, so the darkest and the
 *  lightest twentieth are left out. */
export function spanOfPixels(data: Uint8ClampedArray): Span {
	const found: number[] = [];
	for (let at = 0; at < data.length; at += 4) {
		const linear = (channel: number) => {
			const value = channel / 255;
			return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
		};
		found.push(
			0.2126 * linear(data[at]) + 0.7152 * linear(data[at + 1]) + 0.0722 * linear(data[at + 2])
		);
	}
	if (!found.length) return { low: 0, high: 1 };
	found.sort((a, b) => a - b);
	const cut = Math.floor(found.length / 20);
	return { low: found[cut], high: found[found.length - 1 - cut] };
}

/** The weakest contrast a colour has anywhere on the background, 1 to 21. */
export function contrastOn(hex: string, { low, high }: Span): number {
	const own = luminance(hex);
	if (own > high) return (own + 0.05) / (high + 0.05);
	if (own < low) return (low + 0.05) / (own + 0.05);
	return 1;
}

export type Wordmark = keyof typeof WORDMARK_COLOURS;

/** The wordmark that keeps both of its halves readable best. */
export function bestWordmark(span: Span): { id: Wordmark; contrast: number } {
	return (Object.keys(WORDMARK_COLOURS) as Wordmark[])
		.map((id) => ({
			id,
			contrast: Math.min(...WORDMARK_COLOURS[id].map((hex) => contrastOn(hex, span)))
		}))
		.reduce((best, next) => (next.contrast > best.contrast ? next : best));
}

/** Below 3 : 1 even large letters are hard to make out; 4.5 : 1 is enough for any text. */
export const verdictOf = (contrast: number) =>
	contrast >= 4.5 ? 'good' : contrast >= 3 ? 'large' : 'weak';
export type Verdict = ReturnType<typeof verdictOf>;

/** Where a logo sits on a photo: its middle and its width, as shares of the photo. */
export interface Spot {
	x: number;
	y: number;
	width: number;
}

/** Keeps the logo inside the photo. `ratio` is its height by its width, `photo` the same of the
 *  photo. */
export function inside(spot: Spot, ratio: number, photo: number): Spot {
	const width = Math.min(1, Math.max(0.05, spot.width));
	const tall = Math.min(1, (width * ratio) / photo);
	const keep = (value: number, size: number) => Math.min(1 - size / 2, Math.max(size / 2, value));
	return { width, x: keep(spot.x, width), y: keep(spot.y, tall) };
}
