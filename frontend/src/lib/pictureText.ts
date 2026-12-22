/** Text in exported pictures: the fonts, and how wide a text is before it is drawn. */

/** What has to be there before anything is drawn. */
const FACES = ['16px "HP Simplified"', '16px "BlackedOut"', '16px "Noto Sans"'];

export type Family = 'title' | 'text';

export const FONTS: Record<Family, string> = {
	title: "'HP Simplified', 'Noto Sans', sans-serif",
	text: "'Noto Sans', 'HP Simplified', sans-serif"
};

/** Width of a text in pixels. Pure code gets this passed in, so tests need no browser. */
export type Measure = (text: string, size: number, weight: number, family: Family) => number;

/** Good enough where nothing can be measured, such as on the server. */
export const roughMeasure: Measure = (text, size) => text.length * size * 0.55;

export const fontOf = (size: number, weight: number, family: Family) =>
	`${weight} ${size}px ${FONTS[family]}`;

/**
 * Font for text on a canvas. A canvas rounds the letters to whole pixels of the small size and
 * then enlarges the gaps with them; exact widths keep the text even in a large picture.
 */
export function useFont(
	context: CanvasRenderingContext2D,
	size: number,
	weight: number,
	family: Family
) {
	context.font = fontOf(size, weight, family);
	context.textRendering = 'geometricPrecision';
}

let ruler: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();

/** Real text widths from the browser, measured once per text and font. */
export const canvasMeasure: Measure = (text, size, weight, family) => {
	ruler ??= document.createElement('canvas').getContext('2d');
	if (!ruler) return roughMeasure(text, size, weight, family);
	const key = `${family}${weight}${text}`;
	let width = widths.get(key);
	if (width === undefined) {
		useFont(ruler, 100, weight, family);
		width = ruler.measureText(text).width / 100;
		if (widths.size > 5000) widths.clear();
		widths.set(key, width);
	}
	return width * size;
};

/** Loads the picture's fonts; widths measured with a stand-in font are thrown away. */
export async function loadPictureFonts() {
	try {
		await Promise.all(FACES.map((face) => document.fonts.load(face)));
		await document.fonts.ready;
	} catch {
		// A missing font falls back to the system's; the picture is still drawn.
	}
	widths.clear();
}

/** The text in as few lines as fit the width; the last one is cut when there are too many. */
export function wrap(
	text: string,
	width: number,
	most: number,
	measure: (text: string) => number
): string[] {
	const lines: string[] = [];
	let line = '';
	const words = text.split(/\s+/).filter(Boolean);
	for (const word of words) {
		const longer = line ? `${line} ${word}` : word;
		if (!line || measure(longer) <= width) line = longer;
		else {
			lines.push(line);
			line = word;
		}
	}
	if (line) lines.push(line);
	const cut = (value: string) => {
		if (measure(value) <= width) return value;
		let end = value.length;
		while (end > 1 && measure(`${value.slice(0, end).trimEnd()}…`) > width) end--;
		return `${value.slice(0, end).trimEnd()}…`;
	};
	if (lines.length > most) {
		const rest = lines.slice(most - 1).join(' ');
		return [...lines.slice(0, most - 1), cut(rest)].map(cut);
	}
	return lines.map(cut);
}
