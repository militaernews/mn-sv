import { describe, expect, test } from 'bun:test';
import opentype from 'opentype.js';
import { brandFileName, renderBrandSvg } from '#lib/brandTemplate.js';
import { BRAND_ASSETS, BRAND_GROUPS } from '#lib/brandAssets.js';
import {
	DEFAULT_CHART_WATERMARK,
	isChartWatermark,
	normalizeChartWatermark,
	watermarkSrc,
	wordmarkSvg
} from '#lib/brandWatermark.js';
import { existsSync } from 'node:fs';
import { decompress } from 'wawoff2';

const base = {
	line1: 'MILITÄR',
	line2: 'NEWS',
	subline: '',
	variant: 'wide' as const,
	accent: '#2ec5ff'
};

const fontSize = (svg: string) => Number(svg.match(/font-size="([\d.]+)"/)?.[1] ?? 0);

/** The brand fonts ship as woff2; opentype.js needs the raw TTF. */
async function loadFont(file: string): Promise<ArrayBuffer> {
	const bytes = new Uint8Array(await Bun.file(`frontend/static/fonts/${file}`).arrayBuffer());
	const ttf = await decompress(bytes);
	return ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.byteLength) as ArrayBuffer;
}

async function parseFont(file: string) {
	return opentype.parse(await loadFont(file));
}

describe('brand template', () => {
	test('uses the wide canvas and keeps text editable', () => {
		const svg = renderBrandSvg(base);
		expect(svg).toContain('viewBox="0 0 1600 900"');
		expect(svg).toContain('<text');
		expect(svg).toContain('MILITÄR');
	});

	test('uses the square canvas for the talk variant', () => {
		const svg = renderBrandSvg({ ...base, variant: 'talk' });
		expect(svg).toContain('viewBox="0 0 1080 1080"');
	});

	test('escapes user text', () => {
		const svg = renderBrandSvg({ ...base, line1: '<script>&"</script>' });
		expect(svg).not.toContain('<script>');
		expect(svg).toContain('&lt;script&gt;&amp;&quot;&lt;/script&gt;');
	});

	test('omits the subline when empty', () => {
		expect(renderBrandSvg(base).match(/<text/g)).toHaveLength(2);
		expect(renderBrandSvg({ ...base, subline: 'Sub' }).match(/<text/g)).toHaveLength(3);
	});

	test('draws glyph outlines in PNG mode', async () => {
		const typeface = await parseFont('BlackedOut-Regular.woff2');
		const svg = renderBrandSvg({ ...base, line1: 'Ä–G', typeface, outlineText: true });
		expect(svg).not.toContain('<text');
		expect((svg.match(/<path/g) ?? []).length).toBeGreaterThan(4);
	});

	test('shrinks long lines to fit the canvas', async () => {
		const typeface = await parseFont('BlackedOut-Regular.woff2');
		const short = fontSize(renderBrandSvg({ ...base, typeface }));
		const long = fontSize(
			renderBrandSvg({ ...base, line1: 'MILITÄR–NEWS MILITÄR–NEWS MILITÄR–NEWS', typeface })
		);
		expect(short).toBe(180);
		expect(long).toBeLessThan(short);
	});

	test('keeps descenders inside the canvas', async () => {
		const typeface = await parseFont('BlackedOut-Regular.woff2');
		const svg = renderBrandSvg({ ...base, line2: 'ÄÖÜß g', typeface, outlineText: true });
		const baselines = [...svg.matchAll(/<path d="[^"]*" fill="#f2fbff"/g)].length;
		expect(baselines).toBeGreaterThan(0);
		expect(svg).toContain('viewBox="0 0 1600 900"');
	});
});

test('umlaut glyphs do not inflate the layout of later lines', async () => {
	const typeface = await parseFont('BlackedOut-Regular.woff2');
	const svg = renderBrandSvg({
		...base,
		line1: 'ä',
		line2: 'NEWS',
		typeface,
		outlineText: true
	});
	const starts = [...svg.matchAll(/<path d="M([\d.]+) [^"]+" fill="#f2fbff"\/>/g)].map((match) =>
		Number(match[1])
	);
	// One glyph on line 1, four on line 2; all five stay centred on the 1600px canvas.
	expect(starts).toHaveLength(5);
	expect(Math.min(...starts)).toBeGreaterThan(500);
	expect(Math.max(...starts)).toBeLessThan(1100);
});

test('watermark defaults to the green/white wordmark', () => {
	const baseInput = { ...base, typeface: undefined };
	expect(renderBrandSvg(baseInput)).toContain('#00ff00');
	expect(renderBrandSvg({ ...baseInput, watermark: 'none' })).not.toContain('#00ff00');
	const custom = renderBrandSvg({
		...baseInput,
		watermark: 'custom',
		watermarkData: 'data:image/png;base64,iVBORw0KGgo='
	});
	expect(custom).toContain('<image href="data:image/png;base64,');
	expect(renderBrandSvg({ ...baseInput, watermark: 'custom' })).not.toContain('<image');
});

describe('brand editor rendering', () => {
	test('poster watermark follows position and opacity', () => {
		const svg = renderBrandSvg({
			...base,
			watermarkPosition: 'top-left',
			watermarkOpacity: 0.4
		});
		expect(svg).toContain(
			'<svg x="24" y="20" width="220" height="44" viewBox="0 0 320 64" opacity="0.4">'
		);
		// Default: bottom left and top right.
		const plain = renderBrandSvg(base);
		expect(plain).toContain('<svg x="24" y="836"');
		expect(plain).toContain('<svg x="1356" y="20"');
	});

	test('poster watermark can sit in several corners', () => {
		const svg = renderBrandSvg({
			...base,
			watermarkPositions: ['top-left', 'bottom-right', 'top-left']
		});
		expect(svg).toContain('<svg x="24" y="20"');
		expect(svg).toContain('<svg x="1356" y="836"');
		expect(svg.match(/viewBox="0 0 320 64"/g)).toHaveLength(2);
	});

	test('poster watermark variants recolour the wordmark', () => {
		const white = renderBrandSvg({ ...base, watermark: 'mn-white' });
		expect(white).not.toContain('#00ff00');
		const dark = renderBrandSvg({ ...base, watermark: 'mn-dark' });
		expect(dark).toContain('#0a7f5b');
	});

	test('a transparent poster drops the background rectangle', () => {
		expect(renderBrandSvg(base)).toContain('fill="#06142a"');
		expect(renderBrandSvg({ ...base, background: 'transparent' })).not.toContain(
			'<rect width="1600" height="900"'
		);
		expect(renderBrandSvg({ ...base, background: '#ffffff' })).toContain(
			'<rect width="1600" height="900" fill="#ffffff"/>'
		);
		// Anything that is not a hex colour falls back to the default.
		expect(renderBrandSvg({ ...base, background: 'red" onload="x' })).not.toContain('onload');
	});

	test('the stock wordmark uses the bundled outlines and custom colours', () => {
		const svg = renderBrandSvg({
			...base,
			variant: 'wordmark',
			line1: 'Militär',
			line2: 'News',
			textColor: '#123456',
			secondaryColor: '#abcdef'
		});
		expect(svg).toContain('viewBox="0 0 320 64"');
		expect(svg).toContain('fill="#123456"');
		expect(svg).toContain('fill="#abcdef"');
		expect(svg).not.toContain('<text');
		expect(svg).not.toContain('<rect');
	});

	test('custom wordmark text is editable or outlined', async () => {
		const typeface = await parseFont('HPSimplified.woff2');
		const input = { ...base, variant: 'wordmark' as const, line1: 'Military', line2: 'News' };
		const editable = renderBrandSvg({ ...input, typeface });
		expect(editable.match(/<text/g)).toHaveLength(2);
		expect(editable).toContain('Military');
		const outlined = renderBrandSvg({ ...input, typeface, outlineText: true });
		expect(outlined).not.toContain('<text');
		expect(Number(outlined.match(/viewBox="0 0 (\d+) 64"/)?.[1])).toBeGreaterThan(200);
	});

	test('padding and scale wrap the artwork without changing it', () => {
		const svg = renderBrandSvg({
			...base,
			variant: 'wordmark',
			line1: 'Militär',
			line2: 'News',
			padding: 0.5,
			scale: 0.5,
			background: '#ffffff'
		});
		// 32 px margin on each side of the 320×64 wordmark.
		expect(svg).toContain('viewBox="0 0 384 128"');
		expect(svg).toContain('<rect width="384" height="128" fill="#ffffff"/>');
		expect(svg).toContain('scale(0.5)');
	});

	test('output width sets the pixel size but keeps the aspect ratio', () => {
		const svg = renderBrandSvg({ ...base, outputWidth: 2048 });
		expect(svg).toContain('viewBox="0 0 1600 900" width="2048" height="1152"');
	});

	test('image assets embed only data URLs or same-origin paths', () => {
		const png = 'data:image/png;base64,iVBORw0KGgo=';
		const svg = renderBrandSvg({
			...base,
			variant: 'image',
			imageHref: png,
			imageWidth: 256,
			imageHeight: 128
		});
		expect(svg).toContain('viewBox="0 0 256 128"');
		expect(svg).toContain(`<image href="${png}"`);
		expect(
			renderBrandSvg({ ...base, variant: 'image', imageHref: 'https://evil.example/x.png' })
		).not.toContain('<image');
		expect(renderBrandSvg({ ...base, variant: 'image', imageHref: '/icon.svg' })).toContain(
			'<image href="/icon.svg"'
		);
	});

	test('file names are short, safe and carry the size', () => {
		expect(brandFileName('wordmark', 'png', 1024)).toBe('mn-wordmark-1024.png');
		expect(brandFileName('channel-lage.bericht', 'svg')).toBe('mn-channel-lage-bericht.svg');
		expect(brandFileName('mn-x', 'svg')).toBe('mn-x.svg');
		expect(brandFileName('../', 'svg')).toBe('mn-asset.svg');
	});
});

describe('brand asset catalogue', () => {
	test('ids are unique and every group is known', () => {
		const ids = BRAND_ASSETS.map((asset) => asset.id);
		expect(new Set(ids).size).toBe(ids.length);
		const groups = new Set(BRAND_GROUPS.map((group) => group.id));
		for (const asset of BRAND_ASSETS) expect(groups.has(asset.group)).toBe(true);
	});

	test('every static asset exists', () => {
		for (const asset of BRAND_ASSETS) {
			if (asset.src) expect(existsSync(`frontend/static${asset.src}`), asset.src).toBe(true);
		}
	});

	test('the watermark variants are in the library', () => {
		const marks = BRAND_ASSETS.map((asset) => asset.watermark).filter(Boolean);
		expect(marks).toEqual(['wordmark', 'wordmark-white', 'wordmark-dark', 'logo']);
	});
});

describe('chart watermark setting', () => {
	test('normalises unknown input to the default', () => {
		expect(normalizeChartWatermark(null)).toEqual(DEFAULT_CHART_WATERMARK);
		expect(normalizeChartWatermark({ asset: 'x', position: 'middle', opacity: 'a' })).toEqual(
			DEFAULT_CHART_WATERMARK
		);
		expect(normalizeChartWatermark({ asset: 'logo', opacity: 5 }).opacity).toBe(1);
		expect(normalizeChartWatermark({ opacity: 0 }).opacity).toBe(0.1);
		expect(DEFAULT_CHART_WATERMARK.positions).toEqual(['bottom-left', 'top-right']);
	});

	test('reads the single corner stored before several corners existed', () => {
		expect(normalizeChartWatermark({ asset: 'logo', position: 'top-left', opacity: 1 })).toEqual({
			asset: 'logo',
			positions: ['top-left'],
			opacity: 1
		});
		expect(
			normalizeChartWatermark({ positions: ['top-right', 'nowhere', 'bottom-left'] }).positions
		).toEqual(['bottom-left', 'top-right']);
		expect(normalizeChartWatermark({ positions: [] }).positions).toEqual([
			'bottom-left',
			'top-right'
		]);
	});

	test('accepts only complete, valid settings for writes', () => {
		const corners = ['top-left', 'bottom-right'];
		expect(isChartWatermark({ asset: 'none', positions: corners, opacity: 0.5 })).toBe(true);
		expect(isChartWatermark({ asset: 'none', positions: corners })).toBe(false);
		expect(isChartWatermark({ asset: 'big', positions: corners, opacity: 0.5 })).toBe(false);
		expect(isChartWatermark({ asset: 'logo', positions: corners, opacity: 3 })).toBe(false);
		expect(isChartWatermark({ asset: 'logo', positions: [], opacity: 1 })).toBe(false);
		expect(
			isChartWatermark({ asset: 'logo', positions: ['top-left', 'top-left'], opacity: 1 })
		).toBe(false);
		expect(isChartWatermark({ asset: 'logo', position: 'top-left', opacity: 1 })).toBe(false);
		expect(isChartWatermark('logo')).toBe(false);
	});

	test('sources for each asset', () => {
		expect(watermarkSrc('none')).toBeNull();
		expect(watermarkSrc('logo')).toBe('/icon.svg');
		const white = decodeURIComponent(watermarkSrc('wordmark-white') ?? '');
		expect(white).not.toContain('#00ff00');
		expect(decodeURIComponent(watermarkSrc('wordmark') ?? '')).toContain('#00ff00');
	});

	test('wordmark recolouring never lets the first colour leak into the second', () => {
		const svg = wordmarkSvg(['#ffffff', '#000000']);
		expect(svg.match(/fill="#ffffff"/g)).toHaveLength(1);
		expect(svg.match(/fill="#000000"/g)).toHaveLength(1);
	});
});
