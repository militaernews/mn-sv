/** What can be changed about an asset, and how such a draft travels in a link. */
import { BRAND_ASSETS, type BrandAsset } from '../brandAssets.js';
import type { PosterWatermark } from '../brandTemplate.js';
import {
	DEFAULT_WATERMARK_POSITIONS,
	parseWatermarkPositions,
	type WatermarkPosition
} from '../brandWatermark.js';

export const FONT_IDS = ['blackout', 'hp', 'noto'] as const;
export type FontId = (typeof FONT_IDS)[number];

export interface Options {
	line1: string;
	line2: string;
	subline: string;
	textColor: string;
	secondaryColor: string;
	accent: string;
	/** A colour or `transparent`. */
	background: string;
	padding: number;
	scale: number;
	font: FontId;
	watermark: PosterWatermark;
	watermarkPositions: WatermarkPosition[];
	watermarkOpacity: number;
}

export interface Draft {
	/** Id of the asset. */
	asset: string;
	options: Options;
}

export const LONGEST = { line: 40, subline: 80 } as const;

export const isPoster = ({ variant }: BrandAsset) => variant === 'wide' || variant === 'talk';

/** An asset the way it ships. */
export const defaultsOf = (asset: BrandAsset): Options => ({
	line1: asset.text?.line1 ?? '',
	line2: asset.text?.line2 ?? '',
	subline: asset.text?.subline ?? '',
	textColor: asset.colours?.text ?? '#f2fbff',
	secondaryColor: asset.colours?.secondary ?? '#ffffff',
	accent: asset.colours?.accent ?? '#2ec5ff',
	background: asset.background ?? 'transparent',
	padding: 0,
	scale: 1,
	font: asset.variant === 'wordmark' ? 'hp' : 'blackout',
	watermark: 'mn',
	watermarkPositions: [...DEFAULT_WATERMARK_POSITIONS],
	watermarkOpacity: 1
});

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Only what differs from the shipped asset, so links stay short. Empty when nothing does. */
export function changesOf({ asset, options }: Draft): Partial<Options> {
	const base = BRAND_ASSETS.find((entry) => entry.id === asset);
	if (!base) return {};
	const shipped = defaultsOf(base);
	return Object.fromEntries(
		Object.entries(options).filter(
			([key, value]) =>
				!same(value, shipped[key as keyof Options]) &&
				// An own watermark is a file on this device and cannot travel in a link.
				!(key === 'watermark' && value === 'custom')
		)
	);
}

const TRAVELS: readonly PosterWatermark[] = ['mn', 'mn-white', 'mn-dark', 'none'];

/** A draft from a link: anything that is missing or makes no sense is the shipped value. */
export function readDraft(raw: unknown): Draft | null {
	const fields = (value: unknown) =>
		(value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
	const { asset: id, options } = fields(raw);
	const asset = BRAND_ASSETS.find((entry) => entry.id === id);
	if (!asset) return null;
	const given = fields(options);
	const base = defaultsOf(asset);
	const words = (key: 'line1' | 'line2' | 'subline', most: number) =>
		typeof given[key] === 'string' ? given[key].slice(0, most) : base[key];
	const colour = (key: 'textColor' | 'secondaryColor' | 'accent' | 'background') => {
		const value = given[key];
		if (key === 'background' && value === 'transparent') return value;
		return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
			? value.toLowerCase()
			: base[key];
	};
	const number = (key: 'padding' | 'scale' | 'watermarkOpacity', from: number, to: number) => {
		const value = given[key];
		return typeof value === 'number' && Number.isFinite(value)
			? Math.min(to, Math.max(from, value))
			: base[key];
	};
	return {
		asset: asset.id,
		options: {
			line1: words('line1', LONGEST.line),
			line2: words('line2', LONGEST.line),
			subline: words('subline', LONGEST.subline),
			textColor: colour('textColor'),
			secondaryColor: colour('secondaryColor'),
			accent: colour('accent'),
			background: colour('background'),
			padding: number('padding', 0, 0.5),
			scale: number('scale', 0.25, 2),
			font: FONT_IDS.find((font) => font === given.font) ?? base.font,
			watermark: TRAVELS.find((mark) => mark === given.watermark) ?? base.watermark,
			watermarkPositions:
				parseWatermarkPositions(given.watermarkPositions) ?? base.watermarkPositions,
			watermarkOpacity: number('watermarkOpacity', 0.1, 1)
		}
	};
}
