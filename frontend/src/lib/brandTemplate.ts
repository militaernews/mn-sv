import type opentype from 'opentype.js';
import {
	DEFAULT_WATERMARK_POSITIONS,
	parseWatermarkPositions,
	WORDMARK_COLOURS,
	wordmarkSvg,
	type WatermarkPosition
} from './brandWatermark.js';

/** Posters (`wide`, `talk`), the two-colour wordmark, or a wrapped image (logo, avatar, icon). */
export type BrandVariant = 'wide' | 'talk' | 'wordmark' | 'image';
export type PosterWatermark = 'mn' | 'mn-white' | 'mn-dark' | 'none' | 'custom';

export interface BrandInput {
	line1: string;
	line2: string;
	subline: string;
	variant: BrandVariant;
	accent: string;
	font?: 'hp' | 'blackout' | 'noto';
	fontData?: string;
	fontMime?: string;
	/** Parsed font used for measuring and, for PNG, for drawing glyph outlines. */
	typeface?: opentype.Font;
	/** Draw text as paths instead of editable <text>. Needed for renderers without @font-face. */
	outlineText?: boolean;
	watermark?: PosterWatermark;
	watermarkData?: string;
	/** Corners of the poster watermark. Default: bottom-left and top-right. */
	watermarkPositions?: WatermarkPosition[];
	/** Single corner, as sent before several corners were possible. */
	watermarkPosition?: WatermarkPosition;
	/** 0.1 – 1. Default: 1. */
	watermarkOpacity?: number;
	/** Canvas background: a hex colour or `transparent`. Posters default to navy, others to transparent. */
	background?: string;
	/** Main text colour (poster lines) or the first wordmark half. */
	textColor?: string;
	/** Second wordmark half ("News"). */
	secondaryColor?: string;
	/** Empty margin around the artwork as a fraction of its shorter side (0 – 0.5). */
	padding?: number;
	/** Size of the artwork inside the canvas (0.25 – 2). */
	scale?: number;
	/** Pixel width written to the root element; the height follows the aspect ratio. */
	outputWidth?: number;
	/** For `image`: a data URL (or same-origin path) and its natural size. */
	imageHref?: string;
	imageWidth?: number;
	imageHeight?: number;
}

const FONT_FAMILY = 'BrandFont';

const esc = (value: string) =>
	value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const BASE_SPACING = 6;
const SUB_SPACING = 4;

const HEX = /^#[0-9a-fA-F]{6}$/;
const IMAGE_DATA = /^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const SAME_ORIGIN_PATH = /^\/[A-Za-z0-9._\-/]+$/;

const colour = (value: string | undefined, fallback: string) =>
	value && HEX.test(value) ? value : fallback;
const clamp = (value: number | undefined, min: number, max: number, fallback: number) =>
	Number.isFinite(value) ? Math.min(max, Math.max(min, value as number)) : fallback;

/** `transparent`, a valid hex colour, or the fallback. */
export function brandBackground(value: string | undefined, fallback: string): string {
	if (value === 'transparent') return value;
	return colour(value, fallback);
}

function watermarkMarkup(input: BrandInput, width: number, height: number): string {
	const mode = input.watermark ?? 'mn';
	if (mode === 'none') return '';
	const markWidth = width >= 1200 ? 220 : 176;
	const markHeight = markWidth * 0.2;
	const positions = parseWatermarkPositions(
		input.watermarkPositions ?? input.watermarkPosition
	) ?? [...DEFAULT_WATERMARK_POSITIONS];
	const opacity = clamp(input.watermarkOpacity, 0.1, 1, 1);
	const opacityAttr = opacity < 1 ? ` opacity="${opacity}"` : '';
	const corner = (position: WatermarkPosition) => ({
		x: position.endsWith('left') ? 24 : width - markWidth - 24,
		y: position.startsWith('top') ? 20 : height - markHeight - 20
	});
	if (mode === 'custom') {
		const data = input.watermarkData;
		if (!data || !IMAGE_DATA.test(data)) return '';
		return positions
			.map((position) => {
				const { x, y } = corner(position);
				return `<image href="${data}" x="${x}" y="${y}" width="${markWidth}" height="${markHeight}"${opacityAttr} />`;
			})
			.join('');
	}
	const colours =
		mode === 'mn-white'
			? WORDMARK_COLOURS['wordmark-white']
			: mode === 'mn-dark'
				? WORDMARK_COLOURS['wordmark-dark']
				: WORDMARK_COLOURS.wordmark;
	const inner = wordmarkSvg(colours).replace(/^<svg[^>]*>|<\/svg>$/g, '');
	return positions
		.map((position) => {
			const { x, y } = corner(position);
			return (
				`<svg x="${x}" y="${y}" width="${markWidth}" height="${markHeight}" viewBox="0 0 320 64"${opacityAttr}>` +
				inner +
				'</svg>'
			);
		})
		.join('');
}

/** Measure a line in font units so the layout fits regardless of the chosen font's widths. */
function textWidth(font: opentype.Font, value: string, size: number, spacing: number): number {
	const scale = size / font.unitsPerEm;
	const glyphs = Array.from(value).map(
		(char) => font.charToGlyph(char) ?? font.charToGlyph(String.fromCharCode(0))
	);
	const advance = glyphs.reduce((total, glyph) => total + (glyph.advanceWidth ?? 0) * scale, 0);
	return advance + Math.max(0, glyphs.length - 1) * spacing;
}

/** Lay out glyph outlines on a baseline, centred and spaced like the editable <text>. */
function outlinedText(
	font: opentype.Font,
	value: string,
	x: number,
	y: number,
	size: number,
	spacing: number,
	fill: string
): string {
	const scale = size / font.unitsPerEm;
	const glyphs = Array.from(value).map(
		(char) => font.charToGlyph(char) ?? font.charToGlyph(String.fromCharCode(0))
	);
	// opentype.js rewrites advanceWidth on cached CFF glyphs (notably ä) while drawing.
	// Use the original widths for layout and restore them so later lines stay correct.
	const advances = glyphs.map((glyph) => glyph.advanceWidth ?? 0);
	const advance = advances.reduce((total, value) => total + value * scale, 0);
	const lineWidth = advance + Math.max(0, glyphs.length - 1) * spacing;
	let cursor = x - lineWidth / 2;
	const paths = glyphs.map((glyph, index) => {
		const original = glyph.advanceWidth;
		const data = glyph.getPath(cursor, y, size)?.toPathData(1) ?? '';
		glyph.advanceWidth = original;
		cursor += advances[index] * scale + spacing;
		return `<path d="${data}" fill="${fill}"/>`;
	});
	return paths.join('');
}

/** The radar poster body (without the root element) for `wide` and `talk`. */
function posterContent(input: BrandInput, font: opentype.Font | undefined): Content {
	const wide = input.variant === 'wide';
	const width = wide ? 1600 : 1080;
	const height = wide ? 900 : 1080;
	const cx = width / 2;
	const cy = height / 2;
	const radius = Math.min(width, height) * 0.46;
	const rings = [0.32, 0.5, 0.68, 0.86]
		.map(
			(factor) =>
				`<circle cx="${cx}" cy="${cy}" r="${(radius * factor).toFixed(1)}" fill="none" stroke="#9be7ff" stroke-opacity="0.28" stroke-width="2"/>`
		)
		.join('');
	const ticks = Array.from({ length: 72 }, (_, index) => {
		const angle = (index / 72) * Math.PI * 2;
		const inner = radius * 0.92;
		const outer = radius * (index % 6 === 0 ? 1 : 0.96);
		const x1 = (cx + Math.cos(angle) * inner).toFixed(1);
		const y1 = (cy + Math.sin(angle) * inner).toFixed(1);
		const x2 = (cx + Math.cos(angle) * outer).toFixed(1);
		const y2 = (cy + Math.sin(angle) * outer).toFixed(1);
		return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#9be7ff" stroke-opacity="0.45" stroke-width="2"/>`;
	}).join('');

	const lineSize = wide ? 180 : 130;
	const subSize = wide ? 34 : 30;
	let scale = 1;
	if (font) {
		const maxWidth = width * 0.86;
		const widest = Math.max(
			textWidth(font, input.line1, lineSize, BASE_SPACING),
			textWidth(font, input.line2, lineSize, BASE_SPACING),
			input.subline ? textWidth(font, input.subline, subSize, SUB_SPACING) : 0
		);
		if (widest > maxWidth) scale = maxWidth / widest;
	}
	const fontSize = lineSize * scale;
	const subtitleSize = subSize * scale;
	// Extra space below each baseline so descenders (g, p, ß) are never clipped.
	const line2Y = cy + fontSize * 1.05;
	const subtitleY = line2Y + fontSize * 0.62;

	const text = (
		value: string,
		y: number,
		size: number,
		spacing: number,
		fill: string,
		family: string,
		weight: number
	) =>
		font && input.outlineText
			? outlinedText(font, value, cx, y, size, spacing, fill)
			: `<text x="${cx}" y="${y}" text-anchor="middle" font-family="${family}" font-weight="${weight}" font-size="${size.toFixed(1)}" fill="${fill}" letter-spacing="${spacing}">${esc(value)}</text>`;

	const lineFamily = `${FONT_FAMILY}, Impact, sans-serif`;
	const subFamily = `${FONT_FAMILY}, sans-serif`;
	const accent = esc(colour(input.accent, '#2ec5ff'));
	const textFill = colour(input.textColor, '#f2fbff');
	const background = brandBackground(input.background, '#06142a');

	const body = `${background === 'transparent' ? '' : `<rect width="${width}" height="${height}" fill="${background}"/>`}
<circle cx="${cx}" cy="${cy}" r="${radius}" fill="#0d2648" stroke="${accent}" stroke-opacity="0.6" stroke-width="3"/>
${rings}
<line x1="${cx}" y1="${cy - radius}" x2="${cx}" y2="${cy + radius}" stroke="#9be7ff" stroke-opacity="0.22" stroke-width="2"/>
<line x1="${cx - radius}" y1="${cy}" x2="${cx + radius}" y2="${cy}" stroke="#9be7ff" stroke-opacity="0.22" stroke-width="2"/>
${ticks}
<path d="M${cx} ${cy} L${cx} ${cy - radius * 0.92} A${(radius * 0.92).toFixed(1)} ${(radius * 0.92).toFixed(1)} 0 0 1 ${(cx + radius * 0.55).toFixed(1)} ${(cy - radius * 0.7).toFixed(1)} Z" fill="${accent}" fill-opacity="0.16"/>
${text(input.line1, cy, fontSize, BASE_SPACING, textFill, lineFamily, 900)}
${text(input.line2, line2Y, fontSize, BASE_SPACING, textFill, lineFamily, 900)}
${input.subline ? text(input.subline, subtitleY, subtitleSize, SUB_SPACING, accent, subFamily, 700) : ''}
${watermarkMarkup(input, width, height)}`;
	return { width, height, body, background };
}

interface Content {
	width: number;
	height: number;
	body: string;
	background: string;
}

const WORDMARK_SIZE = 44;
const WORDMARK_BASELINE = 46;
const WORDMARK_GAP = 10;
export const DEFAULT_WORDMARK = ['Militär', 'News'] as const;

/** The two-colour wordmark. The stock text uses the bundled outlines; other text uses the font. */
function wordmarkContent(input: BrandInput, font: opentype.Font | undefined): Content {
	const [defaultFirst, defaultSecond] = WORDMARK_COLOURS.wordmark;
	const first = colour(input.textColor, defaultFirst);
	const second = colour(input.secondaryColor, defaultSecond);
	const background = brandBackground(input.background, 'transparent');
	const line1 = input.line1 ?? DEFAULT_WORDMARK[0];
	const line2 = input.line2 ?? DEFAULT_WORDMARK[1];
	const stock = line1 === DEFAULT_WORDMARK[0] && line2 === DEFAULT_WORDMARK[1];
	const rect = (width: number) =>
		background === 'transparent' ? '' : `<rect width="${width}" height="64" fill="${background}"/>`;

	if (stock && (!font || input.outlineText)) {
		const inner = wordmarkSvg([first, second]).replace(/^<svg[^>]*>|<\/svg>$/g, '');
		return { width: 320, height: 64, body: rect(320) + inner, background };
	}
	// Without a font the width is estimated; the editable text still renders in any viewer.
	const estimate = (value: string) => Array.from(value).length * WORDMARK_SIZE * 0.55;
	const width1 = font ? textWidth(font, line1, WORDMARK_SIZE, 0) : estimate(line1);
	const width2 = font ? textWidth(font, line2, WORDMARK_SIZE, 0) : estimate(line2);
	const gap = line1 && line2 ? WORDMARK_GAP : 0;
	const width = Math.max(64, Math.ceil(4 + width1 + gap + width2 + 4));
	const part = (value: string, start: number, size: number, fill: string) => {
		if (!value) return '';
		return font && input.outlineText
			? outlinedText(font, value, start + size / 2, WORDMARK_BASELINE, WORDMARK_SIZE, 0, fill)
			: `<text x="${start}" y="${WORDMARK_BASELINE}" font-family="${FONT_FAMILY}, 'HP Simplified', Arial, sans-serif" font-weight="700" font-size="${WORDMARK_SIZE}" fill="${fill}">${esc(value)}</text>`;
	};
	const body =
		rect(width) + part(line1, 4, width1, first) + part(line2, 4 + width1 + gap, width2, second);
	return { width, height: 64, body, background };
}

/** An embedded image (logo, avatar, icon) at its natural size. */
function imageContent(input: BrandInput): Content {
	const width = Math.round(clamp(input.imageWidth, 1, 4096, 512));
	const height = Math.round(clamp(input.imageHeight, 1, 4096, 512));
	const background = brandBackground(input.background, 'transparent');
	const href = input.imageHref ?? '';
	const safe = IMAGE_DATA.test(href) || SAME_ORIGIN_PATH.test(href);
	const body =
		(background === 'transparent'
			? ''
			: `<rect width="${width}" height="${height}" fill="${background}"/>`) +
		(safe ? `<image href="${esc(href)}" width="${width}" height="${height}"/>` : '');
	return { width, height, body, background };
}

/** Parse a raw TTF/OTF buffer. opentype.js is several hundred kilobytes, so it is
 * fetched only when a custom font is first used instead of on every page load. */
export async function parseBrandFont(buffer: ArrayBuffer): Promise<opentype.Font> {
	const { default: opentype } = await import('opentype.js');
	return opentype.parse(buffer);
}

/** Render any brand asset as a standalone SVG: the artwork, then padding, scale and background. */
export function renderBrandSvg(input: BrandInput): string {
	const font = input.typeface;
	const content =
		input.variant === 'wordmark'
			? wordmarkContent(input, font)
			: input.variant === 'image'
				? imageContent(input)
				: posterContent(input, font);

	const padding = clamp(input.padding, 0, 0.5, 0);
	const scale = clamp(input.scale, 0.25, 2, 1);
	const margin = Math.round(Math.min(content.width, content.height) * padding);
	const width = content.width + margin * 2;
	const height = content.height + margin * 2;
	const framed = margin > 0 || scale !== 1;

	let body = content.body;
	if (framed) {
		const cx = width / 2;
		const cy = height / 2;
		const transform = `translate(${cx} ${cy}) scale(${scale}) translate(${-content.width / 2} ${-content.height / 2})`;
		const fill =
			content.background === 'transparent'
				? ''
				: `<rect width="${width}" height="${height}" fill="${content.background}"/>\n`;
		body = `${fill}<g transform="${transform}">\n${body}\n</g>`;
	}

	const outputWidth = input.outputWidth ? Math.round(clamp(input.outputWidth, 16, 8192, width)) : 0;
	const size = outputWidth
		? `width="${outputWidth}" height="${Math.round((outputWidth * height) / width)}"`
		: `width="${width}" height="${height}"`;

	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" ${size}>
${input.fontData ? `<style>@font-face{font-family:'${FONT_FAMILY}';src:url(data:${input.fontMime ?? 'font/ttf'};base64,${input.fontData});}</style>` : ''}
${body}
</svg>`;
}

/** A file name such as `mn-wordmark-1024.png` or `mn-poster-wide.svg`. */
export function brandFileName(id: string, extension: 'svg' | 'png', size?: number): string {
	const slug =
		id
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '') || 'asset';
	const prefix = slug.startsWith('mn-') ? '' : 'mn-';
	return `${prefix}${slug}${size ? `-${size}` : ''}.${extension}`;
}
