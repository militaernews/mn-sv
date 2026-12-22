/**
 * Everything a finished picture shows besides the map itself: title, legend, scale, credits,
 * the brand in its corners and a small overview map. Plain shapes again, so the preview on
 * the page and the saved file are the same. Unit-tested in `tests/frontend/geoPicture.test.ts`.
 */
import { roughMeasure, wrap, type Measure } from '#lib/pictureText.js';
import type { WatermarkPosition } from '#lib/brandWatermark.js';
import { lookOf, type Board, type Item, type SymbolId } from './board.js';
import { formatDistance, metresPerPixel, roundBelow } from './measure.js';
import {
	boxPath,
	circlePath,
	drawItems,
	polyline,
	type Box,
	type Dot,
	type Mark
} from './scene.js';

export const FORMATS = {
	wide: { ratio: 16 / 9, width: 1920, height: 1080 },
	square: { ratio: 1, width: 1440, height: 1440 },
	portrait: { ratio: 4 / 5, width: 1296, height: 1620 },
	story: { ratio: 9 / 16, width: 1080, height: 1920 }
} as const;
export type FormatId = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];

/** The largest rectangle of a format that fits into the map with some air around it. */
export function cropFor(format: FormatId, width: number, height: number, air = 12): Box {
	const { ratio } = FORMATS[format];
	const room = { w: Math.max(80, width - 2 * air), h: Math.max(80, height - 2 * air) };
	const w = Math.min(room.w, room.h * ratio);
	const h = w / ratio;
	return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

/** Signs and texts keep a readable share of the picture, whatever the screen size. */
export const pictureScale = (crop: Box) =>
	Math.max(0.62, Math.min(1.5, Math.sqrt(crop.w * crop.h) / 640));

export const PAPER = '#06142a';
const INK = '#eef7ff';
const MUTED = '#a9bdcf';
const GREEN = '#00ff00';

export interface LegendRow {
	look: string;
	item: Item;
	text: string;
}

/** One line for every look in use that has been given a meaning. */
export function legendRows(board: Board): LegendRow[] {
	const rows = new Map<string, LegendRow>();
	for (const item of board.items) {
		const look = lookOf(item);
		if (item.hidden || rows.has(look)) continue;
		rows.set(look, { look, item, text: board.legend[look] ?? '' });
	}
	return [...rows.values()];
}

/** Country outlines as [longitude, latitude] rings. */
export type Outlines = { rings: [number, number][][] }[];

export interface PictureInput {
	w: number;
	h: number;
	board: Board;
	k: number;
	locale: string;
	measure?: Measure;
	icons?: Partial<Record<SymbolId, string>>;
	/** Latitude and zoom for the scale; null hides it, as on a tilted map. */
	scale: { lat: number; zoom: number } | null;
	/** Direction the map is turned to; 0 needs no arrow. */
	bearing: number;
	credit: string;
	watermark: { aspect: number; corners: WatermarkPosition[] } | null;
	overview: { world: Outlines; lat: number; lng: number; span: number } | null;
}

export interface PictureParts {
	marks: Mark[];
	/** Places for the brand picture. */
	brands: Box[];
}

const mercator = (lat: number) =>
	(Math.log(Math.tan(Math.PI / 4 + (Math.max(-84, Math.min(84, lat)) * Math.PI) / 360)) * 180) /
	Math.PI;

/** A small map of the wider surroundings with the picture's place marked in it. */
function overviewMarks(box: Box, input: NonNullable<PictureInput['overview']>, k: number): Mark[] {
	const { world, lat, lng, span } = input;
	// Wide enough to recognise countries, and at least three times the picture itself.
	const wide = Math.min(150, Math.max(34, span * 3.2));
	const scale = box.w / wide;
	const centre = Math.max(-58, Math.min(66, lat));
	const at = (x: number, y: number): Dot => [
		box.x + box.w / 2 + (x - lng) * scale,
		box.y + box.h / 2 - (mercator(y) - mercator(centre)) * scale
	];
	const clamp = ([x, y]: Dot): Dot => [
		Math.max(box.x, Math.min(box.x + box.w, x)),
		Math.max(box.y, Math.min(box.y + box.h, y))
	];
	let land = '';
	for (const { rings } of world)
		for (const outline of rings) {
			const dots = outline.map(([x, y]) => at(x, y));
			const seen = dots.some(
				([x, y]) => x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h
			);
			// Land that covers the whole window has no corner in it, but crosses its frame.
			const xs = dots.map(([x]) => x);
			const ys = dots.map(([, y]) => y);
			const spans =
				Math.min(...xs) < box.x + box.w &&
				Math.max(...xs) > box.x &&
				Math.min(...ys) < box.y + box.h &&
				Math.max(...ys) > box.y;
			if (seen || spans) land += polyline(dots.map(clamp), true);
		}
	const [x, y] = at(lng, lat);
	const size = Math.max(6 * k, span * scale);
	const mark: Mark[] =
		size > 9 * k
			? [
					{
						kind: 'path',
						d: boxPath({ x: x - size / 2, y: y - size * 0.32, w: size, h: size * 0.64 }, 1.5 * k),
						stroke: GREEN,
						width: 1.8 * k
					}
				]
			: [
					{ kind: 'path', d: circlePath(x, y, 7 * k), stroke: GREEN, width: 1.6 * k },
					{ kind: 'path', d: circlePath(x, y, 2.4 * k), fill: GREEN }
				];
	return [
		{ kind: 'path', d: boxPath(box, 5 * k), fill: '#0b2242' },
		{ kind: 'path', d: land, fill: '#5d7a9c', stroke: '#0b2242', width: 0.8 * k },
		...mark,
		{ kind: 'path', d: boxPath(box, 5 * k), stroke: '#dbe7f3', width: 1.4 * k, opacity: 0.8 }
	];
}

export function layoutPicture(input: PictureInput): PictureParts {
	const { w, h, board, k, locale, measure = roughMeasure, watermark } = input;
	const marks: Mark[] = [];
	const brands: Box[] = [];
	/** A navy sheet in a corner; only the inner corner is round. */
	const tab = (box: Box, corner: WatermarkPosition) => {
		const r = 9 * k;
		const { x, y, w: bw, h: bh } = box;
		const paths: Record<WatermarkPosition, string> = {
			'top-left': `M${x} ${y}h${bw}v${bh - r}a${r} ${r} 0 0 1 ${-r} ${r}h${r - bw}Z`,
			'top-right': `M${x} ${y}h${bw}v${bh}h${r - bw}a${r} ${r} 0 0 1 ${-r} ${-r}Z`,
			'bottom-left': `M${x} ${y}h${bw - r}a${r} ${r} 0 0 1 ${r} ${r}v${bh - r}h${-bw}Z`,
			'bottom-right': `M${x + r} ${y}h${bw - r}v${bh}h${-bw}v${r - bh}a${r} ${r} 0 0 1 ${r} ${-r}Z`
		};
		marks.push({ kind: 'path', d: paths[corner], fill: PAPER, opacity: 0.94 });
	};

	const brand = { w: 0, h: 0 };
	const corners = watermark?.corners ?? [];
	if (watermark) {
		const height = (watermark.aspect < 1.5 ? 42 : 17) * k;
		const pad: Dot = [13 * k, 10 * k];
		const inner = { w: height * watermark.aspect, h: height };
		brand.w = inner.w + 2 * pad[0];
		brand.h = inner.h + 2 * pad[1];
		for (const corner of corners) {
			const box = {
				x: corner.endsWith('left') ? 0 : w - brand.w,
				y: corner.startsWith('top') ? 0 : h - brand.h,
				w: brand.w,
				h: brand.h
			};
			tab(box, corner);
			brands.push({ x: box.x + pad[0], y: box.y + pad[1], ...inner });
		}
	}

	/* Title and legend share one sheet at the top left. */
	const topRight = corners.includes('top-right') ? brand.w + 14 * k : 0;
	const room = Math.min(w - topRight - 34 * k, Math.max(w * 0.62, 300 * k), 560 * k);
	const sized = (size: number, weight: number, family: 'title' | 'text') => (text: string) =>
		measure(text, size, weight, family);
	const titleSize = 21 * k;
	const subtitleSize = 13 * k;
	const rowSize = 12.5 * k;
	const title = wrap(board.title.trim(), room, 3, sized(titleSize, 700, 'title'));
	const subtitle = wrap(board.subtitle.trim(), room, 2, sized(subtitleSize, 500, 'text'));
	const rows = legendRows(board).filter((row) => row.text.trim());
	const swatch = 26 * k;
	const rowTexts = rows.map((row) => wrap(row.text, room - swatch, 2, sized(rowSize, 600, 'text')));
	if (title.length || subtitle.length || rows.length) {
		const width =
			Math.max(
				...title.map(sized(titleSize, 700, 'title')),
				...subtitle.map(sized(subtitleSize, 500, 'text')),
				...rowTexts.flat().map((line) => sized(rowSize, 600, 'text')(line) + swatch)
			) +
			30 * k;
		const top = corners.includes('top-left') ? brand.h : 0;
		const lines: Mark[] = [];
		let y = top + 11 * k;
		const left = 17 * k;
		for (const text of title) {
			lines.push({
				kind: 'text',
				x: left,
				y: y + titleSize * 0.92,
				text,
				size: titleSize,
				weight: 700,
				fill: INK,
				family: 'title'
			});
			y += titleSize * 1.16;
		}
		if (title.length && subtitle.length) y += 2 * k;
		for (const text of subtitle) {
			lines.push({
				kind: 'text',
				x: left,
				y: y + subtitleSize,
				text,
				size: subtitleSize,
				weight: 500,
				fill: MUTED,
				family: 'text'
			});
			y += subtitleSize * 1.35;
		}
		if (rows.length && (title.length || subtitle.length)) y += 6 * k;
		rows.forEach((row, i) => {
			const height = Math.max(20 * k, rowTexts[i].length * rowSize * 1.3 + 4 * k);
			lines.push(...legendSample(row.item, [left + 9 * k, y + height / 2], k, input.icons, locale));
			rowTexts[i].forEach((text, line) =>
				lines.push({
					kind: 'text',
					x: left + swatch,
					y:
						y + height / 2 + rowSize * 0.36 + (line - (rowTexts[i].length - 1) / 2) * rowSize * 1.3,
					text,
					size: rowSize,
					weight: 600,
					fill: INK,
					family: 'text'
				})
			);
			y += height;
		});
		const height = y - top + 10 * k;
		tab({ x: 0, y: top, w: width, h: height }, 'top-left');
		marks.push({
			kind: 'path',
			d: boxPath({ x: 6 * k, y: top + 12 * k, w: 3 * k, h: height - 24 * k }, 1.5 * k),
			fill: GREEN
		});
		marks.push(...lines);
	}

	/* Bottom right: credits, above them the scale, above that the overview. */
	const right = w - 8 * k - (corners.includes('bottom-right') ? brand.w : 0);
	const creditSize = 9.5 * k;
	const creditRoom = right - (corners.includes('bottom-left') ? brand.w : 0) - 24 * k;
	const credit = wrap(input.credit, creditRoom, 2, sized(creditSize, 500, 'text'));
	let bottom = h - 6 * k;
	if (credit.length) {
		const width = Math.max(...credit.map(sized(creditSize, 500, 'text')));
		const height = credit.length * creditSize * 1.35 + 5 * k;
		marks.push({
			kind: 'path',
			d: boxPath(
				{ x: right - width - 6 * k, y: bottom - height, w: width + 12 * k, h: height },
				4 * k
			),
			fill: PAPER,
			opacity: 0.72
		});
		credit.forEach((text, i) =>
			marks.push({
				kind: 'text',
				x: right,
				y: bottom - height + 2 * k + creditSize * (1 + i * 1.35),
				text,
				size: creditSize,
				weight: 500,
				fill: '#dbe7f3',
				family: 'text',
				anchor: 'end'
			})
		);
		bottom -= height + 8 * k;
	}
	if (input.scale) {
		const perPixel = metresPerPixel(input.scale.lat, input.scale.zoom);
		const metres = roundBelow(perPixel * 130 * k);
		const length = metres / perPixel;
		const from = right - length;
		const d = `M${from} ${bottom - 6 * k}V${bottom}H${right}V${bottom - 6 * k}`;
		marks.push(
			{ kind: 'path', d, stroke: PAPER, width: 5 * k, opacity: 0.6 },
			{ kind: 'path', d, stroke: '#ffffff', width: 2 * k }
		);
		const text = formatDistance(metres, locale);
		const size = 11.5 * k;
		const width = sized(size, 700, 'text')(text);
		marks.push(
			{
				kind: 'path',
				d: boxPath(
					{
						x: right - length / 2 - width / 2 - 5 * k,
						y: bottom - 22 * k,
						w: width + 10 * k,
						h: 15 * k
					},
					4 * k
				),
				fill: PAPER,
				opacity: 0.72
			},
			{
				kind: 'text',
				x: right - length / 2,
				y: bottom - 10.6 * k,
				text,
				size,
				weight: 700,
				fill: '#ffffff',
				family: 'text',
				anchor: 'middle'
			}
		);
		bottom -= 32 * k;
	}
	if (input.overview) {
		const size = { w: 118 * k, h: 82 * k };
		const box = { x: right - size.w, y: bottom - size.h, ...size };
		marks.push(...overviewMarks(box, input.overview, k));
		bottom -= size.h + 10 * k;
	}
	const turned = ((input.bearing % 360) + 360) % 360;
	if (turned > 1 && turned < 359) {
		const [x, y] = [right - 15 * k, bottom - 17 * k];
		const angle = (-turned * Math.PI) / 180;
		const spin = (dx: number, dy: number): Dot => [
			x + dx * Math.cos(angle) - dy * Math.sin(angle),
			y + dx * Math.sin(angle) + dy * Math.cos(angle)
		];
		const [nx, ny] = spin(0, -21 * k);
		marks.push(
			{ kind: 'path', d: circlePath(x, y, 14 * k), fill: PAPER, opacity: 0.8 },
			{
				kind: 'path',
				d: polyline(
					[spin(0, -10 * k), spin(6 * k, 8 * k), spin(0, 4 * k), spin(-6 * k, 8 * k)],
					true
				),
				fill: '#ffffff'
			},
			{ kind: 'path', d: circlePath(nx, ny, 6.5 * k), fill: PAPER, opacity: 0.8 },
			{
				kind: 'text',
				x: nx,
				y: ny + 3.7 * k,
				text: 'N',
				size: 10 * k,
				weight: 700,
				fill: '#ffffff',
				family: 'text',
				anchor: 'middle'
			}
		);
	}
	return { marks, brands };
}

/** The look of an item in small, for the legend. */
export function legendSample(
	item: Item,
	[x, y]: Dot,
	k: number,
	icons: PictureInput['icons'],
	locale: string
): Mark[] {
	const small = { ...item, name: '', note: '', size: false, label: null, hidden: false };
	const half = 9 * k;
	const places: Dot[] =
		item.kind === 'point' || item.kind === 'circle'
			? [[x, y]]
			: item.kind === 'area'
				? [
						[x - half, y - half * 0.6],
						[x + half * 0.7, y - half * 0.75],
						[x + half, y + half * 0.6],
						[x - half * 0.6, y + half * 0.75]
					]
				: [
						[x - half, y + half * 0.35],
						[x + half, y - half * 0.35]
					];
	if (item.kind === 'circle')
		return [
			{ kind: 'path', d: circlePath(x, y, half * 0.9), fill: item.colour, fillOpacity: 0.2 },
			{
				kind: 'path',
				d: circlePath(x, y, half * 0.9),
				stroke: item.colour,
				width: 2 * k,
				...(item.dashed && { dash: [3 * k, 2.4 * k] })
			}
		];
	const [drawn] = drawItems([{ ...small, points: places.map((_, i) => [i, 0]) }], {
		project: ([i]) => places[i],
		icons,
		locale,
		k: k * (item.kind === 'point' ? 0.5 : 0.6)
	});
	return drawn?.marks ?? [];
}
