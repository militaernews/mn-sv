/** Catalogue of the brand assets shown in the /brand editor. Browser-safe data only. */
import type { BrandVariant } from './brandTemplate.js';
import type { WatermarkAsset } from './brandWatermark.js';

export type BrandGroup = 'wordmarks' | 'posters' | 'logos' | 'social' | 'channels' | 'icons';

export interface BrandAsset {
	/** Stable id, also the base of download file names. */
	id: string;
	group: BrandGroup;
	variant: BrandVariant;
	/** Proper name shown as is; generic assets use `labelKey` for a translated label. */
	name?: string;
	labelKey?: string;
	/** Static file for `image` assets. */
	src?: string;
	/** Natural size of the artwork, used for layout and PNG presets. */
	width: number;
	height: number;
	/** Editable text lines (posters and the wordmark). */
	text?: { line1: string; line2: string; subline?: string };
	/** Default colours for editable assets. */
	colours?: { text?: string; secondary?: string; accent?: string };
	/** Default background; `transparent` unless the artwork has its own. */
	background?: string;
	/** The chart watermark setting this asset corresponds to, if any. */
	watermark?: WatermarkAsset;
}

const logo = (id: string, name: string, src: string): BrandAsset => ({
	id,
	group: 'logos',
	variant: 'image',
	name,
	src,
	width: 512,
	height: 512
});

const social = (id: string, name: string, src: string): BrandAsset => ({
	id,
	group: 'social',
	variant: 'image',
	name,
	src,
	width: 1280,
	height: 640
});

const CHANNELS = [
	'MilitaerNews',
	'MilitaryNewsEN',
	'MilitaryNewsES',
	'MilitaryNewsFR',
	'MilitaryNewsITA',
	'MilitaryNewsBR',
	'MilitaryNewsRU',
	'MilitaryNewsTR',
	'MilitaryNewsFA',
	'MilitaryNewsAR',
	'MilitaryNewsIDN',
	'MilitaerMemes',
	'FinanzPionier',
	'lage.bericht'
];

export const BRAND_ASSETS: BrandAsset[] = [
	{
		id: 'wordmark',
		group: 'wordmarks',
		variant: 'wordmark',
		labelKey: 'brandAssetWordmark',
		width: 320,
		height: 64,
		text: { line1: 'Militär', line2: 'News' },
		colours: { text: '#00ff00', secondary: '#ffffff' },
		watermark: 'wordmark'
	},
	{
		id: 'wordmark-white',
		group: 'wordmarks',
		variant: 'wordmark',
		labelKey: 'brandAssetWordmarkWhite',
		width: 320,
		height: 64,
		text: { line1: 'Militär', line2: 'News' },
		colours: { text: '#ffffff', secondary: '#ffffff' },
		watermark: 'wordmark-white'
	},
	{
		id: 'wordmark-dark',
		group: 'wordmarks',
		variant: 'wordmark',
		labelKey: 'brandAssetWordmarkDark',
		width: 320,
		height: 64,
		text: { line1: 'Militär', line2: 'News' },
		colours: { text: '#0a7f5b', secondary: '#0b1d33' },
		watermark: 'wordmark-dark'
	},
	{
		id: 'poster-wide',
		group: 'posters',
		variant: 'wide',
		labelKey: 'brandWide',
		width: 1600,
		height: 900,
		text: { line1: 'MILITÄR', line2: 'NEWS', subline: '' },
		colours: { text: '#f2fbff', accent: '#2ec5ff' },
		background: '#06142a'
	},
	{
		id: 'poster-square',
		group: 'posters',
		variant: 'talk',
		labelKey: 'brandTalk',
		width: 1080,
		height: 1080,
		text: { line1: 'MILITÄR', line2: 'NEWS', subline: '' },
		colours: { text: '#f2fbff', accent: '#2ec5ff' },
		background: '#06142a'
	},
	{ ...logo('logo', 'MilitärNews', '/icon.svg'), watermark: 'logo' },
	logo('logo-newsmix', 'Newsmix', '/img/newsmix.svg'),
	logo('logo-viz', 'Viz', '/img/viz.svg'),
	logo('logo-geo', 'Geo', '/img/geo.svg'),
	logo('logo-chart', 'Chart', '/img/chart.svg'),
	logo('logo-fwd', 'Fwd', '/img/fwd.svg'),
	logo('logo-socmed', 'Socmed', '/img/socmed.svg'),
	logo('logo-litfass', 'Litfass', '/img/litfass.svg'),
	logo('logo-tartaros', 'Tartaros', '/img/tartaros.svg'),
	logo('logo-ptb-kit', 'PTB kit', '/img/ptb-kit.svg'),
	logo('logo-converters', 'Converters', '/img/converters.svg'),
	logo('logo-intel', 'Intel', '/img/intel.svg'),
	{ ...logo('logo-ww3', 'WW3', '/img/ww3.svg'), width: 64, height: 64 },
	social('social-mn', 'MilitärNews', '/img/mn-social.svg'),
	social('social-newsmix', 'Newsmix', '/img/newsmix-social.svg'),
	social('social-viz', 'Viz', '/img/viz-social.svg'),
	social('social-geo', 'Geo', '/img/geo-social.svg'),
	social('social-chart', 'Chart', '/img/chart-social.svg'),
	social('social-fwd', 'Fwd', '/img/fwd-social.svg'),
	social('social-socmed', 'Socmed', '/img/socmed-social.svg'),
	social('social-litfass', 'Litfass', '/img/litfass-social.svg'),
	social('social-tartaros', 'Tartaros', '/img/tartaros-social.svg'),
	social('social-ptb-kit', 'PTB kit', '/img/ptb-kit-social.svg'),
	social('social-converters', 'Converters', '/img/converters-social.svg'),
	social('social-intel', 'Intel', '/img/intel-social.svg'),
	...CHANNELS.map((name): BrandAsset => ({
		id: `channel-${name}`,
		group: 'channels',
		variant: 'image',
		name,
		src: `/img/channels/${name}.webp`,
		width: 256,
		height: 256
	})),
	{
		id: 'icon',
		group: 'icons',
		variant: 'image',
		labelKey: 'brandAssetAppIcon',
		src: '/icon-512.png',
		width: 512,
		height: 512
	},
	{
		id: 'favicon',
		group: 'icons',
		variant: 'image',
		labelKey: 'brandAssetFavicon',
		src: '/favicon.png',
		width: 64,
		height: 64
	}
];

export const BRAND_GROUPS: { id: BrandGroup; labelKey: string }[] = [
	{ id: 'wordmarks', labelKey: 'brandGroupWordmarks' },
	{ id: 'posters', labelKey: 'brandGroupPosters' },
	{ id: 'logos', labelKey: 'brandGroupLogos' },
	{ id: 'social', labelKey: 'brandGroupSocial' },
	{ id: 'channels', labelKey: 'brandGroupChannels' },
	{ id: 'icons', labelKey: 'brandGroupIcons' }
];

/** PNG export widths offered for every asset. */
export const PNG_SIZES = [512, 1024, 2048] as const;

export const brandAsset = (id: string) => BRAND_ASSETS.find((asset) => asset.id === id);
