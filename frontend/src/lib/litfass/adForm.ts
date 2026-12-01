import type { Ad, ManagedAd } from './types.js';

type Text = { title: string; body: string; cta: string };

export interface Draft {
	url: string;
	emoji: string;
	video: string;
	taskChat: string;
	ab: Text;
	weight: number;
	start: string;
	end: string;
	paused: boolean;
	paid: boolean;
	placements: string[];
	categories: string[];
	variant: 'card' | 'banner' | 'poster';
	background: string;
	color: string;
	accent: string;
	en: Text;
	de: Text;
}

export const PLACEMENTS = ['rewarded', 'banner', 'chat'] as const;
export const CATEGORIES = [
	'news',
	'military',
	'politics',
	'gaming',
	'tech',
	'humor',
	'community',
	'education'
] as const;

/** Emoji shown next to placements and categories in the pickers. */
export const PLACEMENT_ICONS: Record<(typeof PLACEMENTS)[number], string> = {
	rewarded: '🎁',
	banner: '🪧',
	chat: '💬'
};
export const CATEGORY_ICONS: Record<(typeof CATEGORIES)[number], string> = {
	news: '📰',
	military: '🎖️',
	politics: '🏛️',
	gaming: '🎮',
	tech: '💻',
	humor: '😄',
	community: '👥',
	education: '🎓'
};

type Colours = Pick<Draft, 'background' | 'color' | 'accent'>;

/** Colour sets for the advert; the first one is the default look. */
export const STYLE_PRESETS: ({ key: string } & Colours)[] = [
	{ key: 'navy', background: '#0c3a6b', color: '#e6f6ff', accent: '#2ec5ff' },
	{ key: 'night', background: '#0b1220', color: '#f1f5f9', accent: '#f59e0b' },
	{ key: 'paper', background: '#fdf6e3', color: '#1f2937', accent: '#b45309' },
	{ key: 'forest', background: '#14532d', color: '#ecfdf5', accent: '#4ade80' },
	{ key: 'crimson', background: '#7f1d1d', color: '#fef2f2', accent: '#fca5a5' },
	{ key: 'mono', background: '#111111', color: '#ffffff', accent: '#e5e5e5' }
];

/** The preset whose colours the draft uses, or '' for custom colours. */
export function presetOf(draft: Colours): string {
	const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
	return (
		STYLE_PRESETS.find(
			(preset) =>
				same(preset.background, draft.background) &&
				same(preset.color, draft.color) &&
				same(preset.accent, draft.accent)
		)?.key ?? ''
	);
}

/** The colours of a preset, or null for an unknown key. */
export function presetColours(key: string): Colours | null {
	const preset = STYLE_PRESETS.find((item) => item.key === key);
	return preset
		? { background: preset.background, color: preset.color, accent: preset.accent }
		: null;
}

const blank = (): Text => ({ title: '', body: '', cta: '' });

export const emptyDraft = (): Draft => ({
	url: 'https://t.me/',
	emoji: '📰',
	video: '',
	taskChat: '',
	ab: blank(),
	weight: 1,
	start: '',
	end: '',
	paused: true,
	paid: false,
	placements: [],
	categories: [],
	variant: 'card',
	background: '#0c3a6b',
	color: '#e6f6ff',
	accent: '#2ec5ff',
	en: blank(),
	de: blank()
});

export function fromAd(ad: ManagedAd): Draft {
	return {
		...emptyDraft(),
		url: ad.url,
		emoji: ad.emoji ?? '',
		video: ad.video ?? '',
		taskChat: ad.task?.chat ?? '',
		ab: ad.ab ? { ...ad.ab } : blank(),
		weight: ad.weight ?? 1,
		start: ad.start ?? '',
		end: ad.end ?? '',
		paused: Boolean(ad.paused),
		paid: Boolean(ad.paid),
		placements: [...(ad.placements ?? [])],
		categories: [...(ad.categories ?? [])],
		variant: ad.style?.variant ?? 'card',
		background: ad.style?.background ?? '#0c3a6b',
		color: ad.style?.color ?? '#e6f6ff',
		accent: ad.style?.accent ?? '#2ec5ff',
		en: { ...blank(), ...ad.text.en },
		de: { ...blank(), ...ad.text.de }
	};
}

/** The body for `create_ad` / `update_ad`. Empty optional fields become null. */
export function toPayload(draft: Draft, id?: string): Record<string, unknown> {
	return {
		...(id ? { id } : {}),
		url: draft.url.trim(),
		emoji: draft.emoji || null,
		video: draft.video || null,
		taskChat: draft.taskChat || null,
		...(draft.ab.title ? { ab: draft.ab } : {}),
		weight: Number(draft.weight),
		start: draft.start || null,
		end: draft.end || null,
		paused: draft.paused,
		paid: draft.paid,
		placements: draft.placements,
		categories: draft.categories,
		style: {
			variant: draft.variant,
			background: draft.background,
			color: draft.color,
			accent: draft.accent
		},
		text: { en: draft.en, ...(draft.de.title ? { de: draft.de } : {}) }
	};
}

/** A preview advert built from the form. */
export function asAd(draft: Draft, id = 'preview'): Ad {
	return {
		id,
		url: draft.url,
		emoji: draft.emoji || undefined,
		video: draft.video || undefined,
		weight: draft.weight,
		start: draft.start || undefined,
		end: draft.end || undefined,
		text: { en: draft.en, ...(draft.de.title ? { de: draft.de } : {}) },
		style: {
			variant: draft.variant,
			background: draft.background,
			color: draft.color,
			accent: draft.accent
		},
		categories: draft.categories,
		...(draft.taskChat ? { task: { type: 'join' as const, chat: draft.taskChat } } : {})
	};
}

/** Why a step of the form cannot be left yet, as a message key, or null. */
export function draftProblem(draft: Draft, step: 'link' | 'texts'): string | null {
	if (step === 'link') {
		const url = draft.url.trim();
		if (!url.startsWith('https://') || url.includes(' ') || !URL.canParse(url)) return 'eHttps';
		const { hostname, pathname } = new URL(url);
		// The form starts at `https://t.me/`; that alone is not a destination yet.
		return hostname.includes('.') && !(hostname === 't.me' && pathname === '/') ? null : 'eHttps';
	}
	return draft.en.title.trim() && draft.en.body.trim() && draft.en.cta.trim() ? null : 'needText';
}
