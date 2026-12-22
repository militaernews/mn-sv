/** Watermark choices shared by the brand editor, the chart tool, geo and the server.
 *
 * Browser-safe and dependency-free: the chart and geo pages import it without pulling
 * in the font tooling that the full brand template needs.
 */
import { MN_WATERMARK_PATHS } from './watermarkPaths.js';

export const WATERMARK_ASSETS = [
	'wordmark',
	'wordmark-white',
	'wordmark-dark',
	'logo',
	'none'
] as const;
export type WatermarkAsset = (typeof WATERMARK_ASSETS)[number];

export const WATERMARK_POSITIONS = [
	'bottom-left',
	'bottom-right',
	'top-left',
	'top-right'
] as const;
export type WatermarkPosition = (typeof WATERMARK_POSITIONS)[number];

export interface ChartWatermark {
	asset: WatermarkAsset;
	/** One or more corners, in `WATERMARK_POSITIONS` order, without duplicates. */
	positions: WatermarkPosition[];
	/** 0.1 – 1. */
	opacity: number;
}

/** Corners used when nothing (valid) is chosen. */
export const DEFAULT_WATERMARK_POSITIONS: readonly WatermarkPosition[] = [
	'bottom-left',
	'top-right'
];

/** The chart tool and geo default. */
export const DEFAULT_CHART_WATERMARK: ChartWatermark = {
	asset: 'wordmark',
	positions: [...DEFAULT_WATERMARK_POSITIONS],
	opacity: 1
};

/** Valid corners from a list or a single legacy corner, deduplicated and in canonical
 * order; null when nothing valid is left. */
export function parseWatermarkPositions(raw: unknown): WatermarkPosition[] | null {
	const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
	const positions = WATERMARK_POSITIONS.filter((position) => list.includes(position));
	return positions.length ? positions : null;
}

const WORDMARK_GREEN = '#00ff00';
const WORDMARK_WHITE = '#ffffff';

/** Colours for the two halves ("Militär", "News") of each wordmark variant. */
export const WORDMARK_COLOURS: Record<
	Exclude<WatermarkAsset, 'logo' | 'none'>,
	[string, string]
> = {
	wordmark: [WORDMARK_GREEN, WORDMARK_WHITE],
	'wordmark-white': [WORDMARK_WHITE, WORDMARK_WHITE],
	'wordmark-dark': ['#0a7f5b', '#0b1d33']
};

/** Static file used for the radar logo watermark. */
export const LOGO_SRC = '/icon.svg';

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Coerce anything (stored JSON, a request body) into a valid setting. */
export function normalizeChartWatermark(raw: unknown): ChartWatermark {
	const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	const asset = WATERMARK_ASSETS.includes(value.asset as WatermarkAsset)
		? (value.asset as WatermarkAsset)
		: DEFAULT_CHART_WATERMARK.asset;
	// Settings saved before multiple corners existed carry a single `position`.
	const positions = parseWatermarkPositions(value.positions ?? value.position) ?? [
		...DEFAULT_CHART_WATERMARK.positions
	];
	const number = Number(value.opacity);
	const opacity = Number.isFinite(number)
		? Math.round(Math.min(1, Math.max(0.1, number)) * 100) / 100
		: DEFAULT_CHART_WATERMARK.opacity;
	return { asset, positions, opacity };
}

/** True when `raw` is already a complete, valid setting (used to reject bad writes). */
export function isChartWatermark(raw: unknown): raw is ChartWatermark {
	if (!raw || typeof raw !== 'object') return false;
	const normal = normalizeChartWatermark(raw);
	const value = raw as Record<string, unknown>;
	return (
		value.asset === normal.asset &&
		Array.isArray(value.positions) &&
		value.positions.length === normal.positions.length &&
		value.positions.every((position) => normal.positions.includes(position)) &&
		typeof value.opacity === 'number' &&
		Math.abs(value.opacity - normal.opacity) < 0.005
	);
}

/** The empty edge around the letters, and the frame that cuts it off. */
const WORDMARK_FRAME = { loose: [0, 0, 320, 64], tight: [6, 14, 238, 33] } as const;
type Frame = keyof typeof WORDMARK_FRAME;

/**
 * The outlined wordmark in the given two colours. `loose` (320 × 64) keeps the empty edge
 * around the letters; `tight` ends at the letters, so it lines up with text beside it.
 */
export function wordmarkSvg(
	colours: [string, string] = [WORDMARK_GREEN, WORDMARK_WHITE],
	frame: Frame = 'loose'
): string {
	const [first, second] = colours.map((colour) => (HEX.test(colour) ? colour : WORDMARK_WHITE));
	// Each path carries exactly one of the two source fills; swap it in one step so a
	// colour chosen for the first half can never be picked up by the second swap.
	const paths = MN_WATERMARK_PATHS.map((path) =>
		path.replace(/fill="(#[0-9a-fA-F]{6})"/, (_, fill: string) =>
			fill.toLowerCase() === WORDMARK_GREEN ? `fill="${first}"` : `fill="${second}"`
		)
	).join('');
	const box = WORDMARK_FRAME[frame];
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}">${paths}</svg>`;
}

/** An `<img>`-ready source for a watermark asset, or null for `none`. */
export function watermarkSrc(asset: WatermarkAsset, frame: Frame = 'loose'): string | null {
	if (asset === 'none') return null;
	if (asset === 'logo') return LOGO_SRC;
	const svg = wordmarkSvg(WORDMARK_COLOURS[asset], frame);
	return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Width/height ratio of each asset, for layout. */
export const watermarkAspect = (asset: WatermarkAsset, frame: Frame = 'loose') =>
	asset === 'logo' ? 1 : WORDMARK_FRAME[frame][2] / WORDMARK_FRAME[frame][3];
