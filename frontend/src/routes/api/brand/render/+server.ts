import { error, json } from '@sveltejs/kit';
import * as opentype from 'opentype.js';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { decompress } from 'wawoff2';
import { resolve } from 'node:path';
import {
	brandBackground,
	renderBrandSvg,
	type BrandInput,
	type BrandVariant,
	type PosterWatermark
} from '#lib/brandTemplate.js';
import { parseWatermarkPositions } from '#lib/brandWatermark.js';
import { track } from '#lib/server/telemetry/telemetry.js';

export async function POST({ request, cookies, locals }) {
	const body = ((await request.json().catch(() => null)) ?? {}) as Partial<BrandInput> & {
		size?: number;
	};
	const variant: BrandVariant =
		body.variant === 'talk' || body.variant === 'wordmark' || body.variant === 'image'
			? body.variant
			: 'wide';
	const wordmark = variant === 'wordmark';
	const line1 =
		String(body.line1 ?? '')
			.slice(0, 40)
			.trim() || (wordmark ? 'Militär' : 'MILITÄR');
	const line2 =
		String(body.line2 ?? '')
			.slice(0, 40)
			.trim() || (wordmark ? 'News' : 'NEWS');
	const subline = String(body.subline ?? '')
		.slice(0, 80)
		.trim();
	const hex = (value: unknown) =>
		typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : undefined;
	const accent = hex(body.accent) ?? '#2ec5ff';
	const number = (value: unknown) => (Number.isFinite(Number(value)) ? Number(value) : undefined);
	const imageHref =
		variant === 'image' &&
		typeof body.imageHref === 'string' &&
		body.imageHref.length <= 4_000_000 &&
		/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(body.imageHref)
			? body.imageHref
			: undefined;
	if (variant === 'image' && !imageHref) throw error(400, 'An embedded image is required');
	const size = number(body.size);

	const watermarkRaw = body.watermark;
	const watermark: PosterWatermark = (['none', 'custom', 'mn-white', 'mn-dark'] as const).includes(
		watermarkRaw as never
	)
		? (watermarkRaw as PosterWatermark)
		: 'mn';
	let watermarkData: string | undefined;
	if (watermark === 'custom' && locals.viewer.rights.has('brand')) {
		const candidate = body.watermarkData ?? '';
		if (
			candidate.length <= 1_500_000 &&
			/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(candidate)
		) {
			watermarkData = candidate;
		}
	}

	const font: 'hp' | 'blackout' | 'noto' =
		body.font === 'blackout' || body.font === 'noto' ? body.font : 'hp';
	let fontData = '';
	let typeface: opentype.Font | undefined;
	try {
		const loaded = await loadFont(font);
		fontData = loaded.woff2.toString('base64');
		typeface = loaded.typeface;
	} catch {
		throw error(500, 'Brand font could not be loaded');
	}
	const input = {
		line1,
		line2,
		subline,
		variant,
		accent,
		font,
		fontData,
		fontMime: 'font/woff2',
		typeface,
		watermark,
		watermarkData,
		// Older clients send one `watermarkPosition`; newer ones a list of corners.
		watermarkPositions:
			parseWatermarkPositions(body.watermarkPositions ?? body.watermarkPosition) ?? undefined,
		watermarkOpacity: number(body.watermarkOpacity),
		background:
			typeof body.background === 'string'
				? brandBackground(body.background, '') || undefined
				: undefined,
		textColor: hex(body.textColor),
		secondaryColor: hex(body.secondaryColor),
		padding: number(body.padding),
		scale: number(body.scale),
		imageHref,
		imageWidth: number(body.imageWidth),
		imageHeight: number(body.imageHeight)
	};
	// The downloadable SVG keeps editable <text>; PNG uses outlined glyphs because
	// librsvg/sharp does not honour @font-face data URLs.
	const svg = renderBrandSvg(input);
	const raster = renderBrandSvg({
		...input,
		outlineText: true,
		outputWidth: size ? Math.min(4096, Math.max(16, Math.round(size))) : undefined
	});
	const png = await sharp(Buffer.from(raster)).png().toBuffer();
	await track(request, cookies, 'brand_render', variant, { font, watermark, size: size ?? 0 });

	return json({
		svg,
		svgUrl: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
		pngUrl: `data:image/png;base64,${png.toString('base64')}`
	});
}

interface LoadedFont {
	woff2: Buffer;
	typeface: opentype.Font;
}

const FONT_FILES = {
	hp: 'HPSimplified.woff2',
	blackout: 'BlackedOut-Regular.woff2',
	noto: 'NotoSans-Regular.woff2'
} as const;

/** Font bytes, unpacked TTF and parsed typeface per font, read once: the files
 * never change while the server runs and every render would pay for them again. */
const fonts = new Map<string, LoadedFont>();

async function loadFont(font: keyof typeof FONT_FILES): Promise<LoadedFont> {
	const file = FONT_FILES[font];
	const kept = fonts.get(file);
	if (kept) return kept;
	const woff2 = await readFile(resolve(process.cwd(), 'frontend/static/fonts', file));
	// The SVG embeds the woff2 as-is; opentype.js only reads raw TTF for the
	// outlined PNG, so the woff2 is unpacked for that path.
	const ttf = await decompress(woff2);
	const buffer = ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.byteLength);
	const loaded: LoadedFont = { woff2, typeface: opentype.parse(buffer as ArrayBuffer) };
	fonts.set(file, loaded);
	return loaded;
}
