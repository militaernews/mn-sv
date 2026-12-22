/** The rules behind the brand page: colours, readable pairs, drafts in links and the ZIP. */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
	adjusted,
	asRatio,
	BRAND_HEXES,
	brandColoursOn,
	ENOUGH,
	parseColour,
	SITE_COLOURS,
	written
} from '../../frontend/src/lib/brand/palette.js';
import {
	bestWordmark,
	contrastOn,
	inside,
	spanOf,
	spanOfPixels,
	verdictOf
} from '../../frontend/src/lib/brand/ground.js';
import {
	changesOf,
	defaultsOf,
	LONGEST,
	readDraft,
	type Options
} from '../../frontend/src/lib/brand/draft.js';
import { zip } from '../../frontend/src/lib/brand/zip.js';
import { BRAND_ASSETS } from '../../frontend/src/lib/brandAssets.js';
import { contrast } from '../../frontend/src/lib/chart/colour.js';
import { pack, unpack } from '../../frontend/src/lib/packed.js';

const asset = (id: string) => BRAND_ASSETS.find((entry) => entry.id === id)!;

describe('colours', () => {
	test('are the ones the site is drawn with', () => {
		const css = readFileSync(new URL('../../frontend/src/app.css', import.meta.url), 'utf8');
		for (const { token, dark, light } of SITE_COLOURS) {
			const values = css.matchAll(new RegExp(`^\\s*${token}: (#[0-9a-f]{6});`, 'gm'));
			// The dark theme stands there twice: as the choice of the reader and of the system.
			const found = [...new Set(Array.from(values, ([, value]) => value))];
			expect({ token, found: found.toSorted() }).toEqual({
				token,
				found: [dark, light].toSorted()
			});
		}
	});

	test('are written the way they are pasted elsewhere', () => {
		expect(written('#2ec5ff', 'hex')).toBe('#2ec5ff');
		expect(written('#2ec5ff', 'rgb')).toBe('rgb(46 197 255)');
		expect(written('#2ec5ff', 'hsl')).toBe('hsl(197 100% 59%)');
		expect(written('#2ec5ff', 'css', '--accent')).toBe('var(--accent)');
		expect(written('#2ec5ff', 'css')).toBe('#2ec5ff');
		// Reference values of the CSS Color 4 specification.
		expect(written('#ff0000', 'oklch')).toBe('oklch(0.628 0.258 29.2)');
		expect(written('#ffffff', 'oklch')).toBe('oklch(1 0 0)');
		expect(written('#808080', 'hsl')).toBe('hsl(0 0% 50%)');
		expect(written('#ff0080', 'hsl')).toBe('hsl(330 100% 50%)');
	});

	test('are understood in the usual spellings', () => {
		for (const text of ['#2EC5FF', '2ec5ff', ' rgb(46, 197, 255) ', 'rgba(46 197 255 / 50%)'])
			expect(parseColour(text)).toBe('#2ec5ff');
		expect(parseColour('#fff')).toBe('#ffffff');
		for (const text of ['', '#ff', 'blue', 'rgb(300 0 0)', '#12345g', '12345'])
			expect(parseColour(text)).toBeNull();
	});
});

describe('contrast', () => {
	test('a colour is changed only as far as the limit needs', () => {
		const darker = adjusted('#2ec5ff', '#ffffff')!;
		expect(contrast(darker, '#ffffff')).toBeGreaterThanOrEqual(ENOUGH.text);
		expect(contrast(darker, '#ffffff')).toBeLessThan(5);
		expect(adjusted('#06142a', '#ffffff')).toBeNull();
		// Lighter on a dark background, darker on a light one.
		expect(contrast(adjusted('#0a7f5b', '#06142a')!, '#000000')).toBeGreaterThan(
			contrast('#0a7f5b', '#000000')
		);
	});

	test('only readable colours of the brand are suggested, similar ones first', () => {
		const found = brandColoursOn('#ffffff', '#2ec5ff');
		expect(found.length).toBeGreaterThan(3);
		for (const hex of found) {
			expect(BRAND_HEXES).toContain(hex);
			expect(contrast(hex, '#ffffff')).toBeGreaterThanOrEqual(4.5);
		}
		expect(found[0]).toBe('#0974ad');
		expect(brandColoursOn('#808080', '#ffffff', 21)).toEqual([]);
	});

	test('is never rounded up to a limit it misses', () => {
		expect(asRatio(4.49, 'en')).toBe('4.4');
		expect(asRatio(4.5, 'de')).toBe('4,5');
		expect(asRatio(21, 'en')).toBe('21');
	});
});

describe('what a logo stands on', () => {
	test('the readable wordmark is found for a background', () => {
		expect(bestWordmark(spanOf('#ffffff')).id).toBe('wordmark-dark');
		expect(bestWordmark(spanOf('#06142a')).id).toBe('wordmark-white');
		expect(bestWordmark(spanOf('#06142a')).contrast).toBeCloseTo(18.4, 1);
		expect(verdictOf(contrastOn('#ffffff', spanOf('#ffffff')))).toBe('weak');
		expect(verdictOf(3.2)).toBe('large');
		expect(verdictOf(4.5)).toBe('good');
	});

	test('a photo is judged by its worst part, without single stray pixels', () => {
		const pixels = (...greys: number[]) =>
			new Uint8ClampedArray(greys.flatMap((grey) => [grey, grey, grey, 255]));
		const calm = spanOfPixels(pixels(...Array<number>(99).fill(20), 255));
		expect(calm.high).toBeCloseTo(calm.low);
		const busy = spanOfPixels(pixels(...Array.from({ length: 100 }, (_, i) => i * 2.55)));
		expect(contrastOn('#808080', busy)).toBe(1);
		expect(contrastOn('#ffffff', busy)).toBeLessThan(1.3);
		expect(spanOfPixels(new Uint8ClampedArray())).toEqual({ low: 0, high: 1 });
	});

	test('a logo never leaves the photo', () => {
		const wide = { x: 0.99, y: -3, width: 0.5 };
		expect(inside(wide, 0.2, 0.5)).toEqual({ x: 0.75, y: 0.1, width: 0.5 });
		expect(inside({ x: 0.5, y: 0.5, width: 9 }, 0.2, 0.5).width).toBe(1);
		// Taller than the photo: it stays in the middle.
		expect(inside({ x: 0.2, y: 0.9, width: 1 }, 2, 0.5)).toEqual({ x: 0.5, y: 0.5, width: 1 });
	});
});

describe('a draft in a link', () => {
	const draft = (id: string, options: Partial<Options>) => ({
		asset: id,
		options: { ...defaultsOf(asset(id)), ...options }
	});

	test('comes back as it was, and holds only what was changed', async () => {
		const made = draft('poster-wide', {
			line1: 'LAGE',
			subline: 'Täglich um 20 Uhr',
			scale: 0.8,
			watermarkPositions: ['top-left']
		});
		const changes = changesOf(made);
		expect(Object.keys(changes).toSorted()).toEqual([
			'line1',
			'scale',
			'subline',
			'watermarkPositions'
		]);
		const code = await pack({ asset: made.asset, options: changes });
		expect(code).toMatch(/^[\w-]+$/);
		expect(readDraft(await unpack(code))).toEqual(made);
		expect(changesOf(draft('wordmark', {}))).toEqual({});
	});

	test('nonsense becomes the shipped value, an unknown asset nothing', () => {
		expect(readDraft(null)).toBeNull();
		expect(readDraft({ asset: 'nope' })).toBeNull();
		const read = readDraft({
			asset: 'wordmark',
			options: {
				line1: 'x'.repeat(500),
				line2: 7,
				textColor: 'url(https://example.org)',
				background: 'transparent',
				scale: 99,
				padding: Number.NaN,
				font: 'comic',
				watermark: 'custom',
				watermarkPositions: ['middle']
			}
		})!;
		expect(read.options).toEqual({
			...defaultsOf(asset('wordmark')),
			line1: 'x'.repeat(LONGEST.line),
			scale: 2
		});
	});

	test('an own watermark stays on the device', () => {
		expect(changesOf(draft('poster-wide', { watermark: 'custom' }))).toEqual({});
	});
});

describe('the ZIP', () => {
	const text = (words: string) => new TextEncoder().encode(words);
	const files = [
		{ name: 'militaernews-logo.svg', bytes: text('<svg/>') },
		{ name: 'Zeichen-ä-ї.txt', bytes: text('zwei') },
		{ name: 'leer.txt', bytes: new Uint8Array() }
	];

	test('holds every file with its name, size and checksum', () => {
		const bytes = zip(files, new Date(2026, 11, 22, 15, 30, 10));
		const view = new DataView(bytes.buffer);
		const end = bytes.length - 22;
		expect(view.getUint32(end, true)).toBe(0x06054b50);
		expect(view.getUint16(end + 10, true)).toBe(files.length);
		let at = view.getUint32(end + 16, true);
		expect(at + view.getUint32(end + 12, true)).toBe(end);
		for (const file of files) {
			expect(view.getUint32(at, true)).toBe(0x02014b50);
			const long = view.getUint16(at + 28, true);
			const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + long));
			expect(name).toBe(file.name);
			expect(view.getUint32(at + 16, true)).toBe(Bun.hash.crc32(file.bytes));
			expect(view.getUint32(at + 24, true)).toBe(file.bytes.length);
			// The entry points to the file itself.
			const start = view.getUint32(at + 42, true);
			expect(view.getUint32(start, true)).toBe(0x04034b50);
			const from = start + 30 + view.getUint16(start + 26, true);
			expect(bytes.slice(from, from + file.bytes.length)).toEqual(file.bytes);
			at += 46 + long;
		}
	});
});
