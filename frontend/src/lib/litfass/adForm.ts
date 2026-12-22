import type { Ad, AdText, ManagedAd } from './types.js';

/** The languages the form offers. English is required, because every other one falls back to it. */
export const LANGS = ['en', 'de', 'uk'] as const;
export type Lang = (typeof LANGS)[number];
export const TEXT_FIELDS = ['title', 'body', 'cta'] as const;

/** What the server accepts at most, in characters. */
export const LIMITS: Record<keyof AdText, number> = { title: 60, body: 200, cta: 30 };
/** The length the server counts: characters, so an emoji is one and not two. */
export const lengthOf = (text: string) => [...text.trim()].length;

export interface Draft extends Record<Lang, AdText> {
	url: string;
	emoji: string;
	video: string;
	taskChat: string;
	ab: AdText;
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
	/** Texts in languages the form does not offer, written in the bot. They are kept as they are. */
	more: Record<string, AdText>;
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

const blank = (): AdText => ({ title: '', body: '', cta: '' });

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
	de: blank(),
	uk: blank(),
	more: {}
});

export function fromAd(ad: ManagedAd): Draft {
	const { en, de, uk, ...more } = ad.text;
	return {
		...emptyDraft(),
		url: ad.url,
		emoji: ad.emoji ?? '',
		video: ad.video ?? '',
		taskChat: ad.task_chat ?? '',
		ab: { ...blank(), ...ad.ab },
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
		en: { ...blank(), ...en },
		de: { ...blank(), ...de },
		uk: { ...blank(), ...uk },
		more
	};
}

const trimmed = ({ title, body, cta }: AdText): AdText => ({
	title: title.trim(),
	body: body.trim(),
	cta: cta.trim()
});
/** Whether anything was written into a text at all. */
export const isStarted = (text: AdText) => TEXT_FIELDS.some((field) => text[field].trim());

/** Every text of a draft that is not empty, by language. */
const textsOf = (draft: Draft): Record<string, AdText> => ({
	...draft.more,
	en: trimmed(draft.en),
	...Object.fromEntries(
		LANGS.filter((lang) => lang !== 'en' && isStarted(draft[lang])).map((lang) => [
			lang,
			trimmed(draft[lang])
		])
	)
});

/**
 * The body for `create_ad` / `update_ad`. Empty optional fields become null and a removed A/B
 * variant `{}`, because the server keeps what is left out. The join task is not part of it: see
 * `saveAd` in `api.ts`.
 */
export function toPayload(draft: Draft, id?: string): Record<string, unknown> {
	return {
		...(id ? { id } : {}),
		url: draft.url.trim(),
		emoji: draft.emoji.trim() || null,
		video: draft.video.trim() || null,
		ab: hasAb(draft) ? trimmed(draft.ab) : {},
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
		text: textsOf(draft)
	};
}

/** The channel people have to join, the way the server stores it; null without a task. */
export const taskOf = (draft: Draft): string | null => chatOf(draft.taskChat);

/** A preview advert built from the form. */
export function asAd(draft: Draft, id = 'preview'): Ad {
	const task = taskOf(draft);
	return {
		id,
		url: draft.url,
		emoji: draft.emoji || undefined,
		video: draft.video || undefined,
		weight: draft.weight,
		start: draft.start || undefined,
		end: draft.end || undefined,
		text: textsOf(draft),
		style: {
			variant: draft.variant,
			background: draft.background,
			color: draft.color,
			accent: draft.accent
		},
		categories: draft.categories,
		...(task ? { task: { type: 'join' as const, chat: task } } : {})
	};
}

/** Whether a second text variant is being edited at all. */
export const hasAb = (draft: Draft): boolean => isStarted(draft.ab);

/** The draft as one side of the A/B test: `b` swaps the English text for the variant. */
export function previewDraft(draft: Draft, variant: 'a' | 'b'): Draft {
	return variant === 'a' ? draft : { ...draft, en: { ...draft.ab } };
}

/** Field-level problems of a draft, keyed by field (`en.title`, `url`…), as message keys. */
export type DraftErrors = Record<string, string>;

const STEPS = ['link', 'texts', 'look', 'settings'] as const;
export type DraftStep = (typeof STEPS)[number];

/** Which fields each wizard step owns, so a step only reports its own problems. */
export const STEP_FIELDS: Record<DraftStep, string[]> = {
	link: ['url', 'video', 'taskChat'],
	texts: [...LANGS, 'ab'].flatMap((lang) => TEXT_FIELDS.map((field) => `${lang}.${field}`)),
	look: ['background', 'color', 'accent'],
	settings: ['weight', 'start', 'end']
};

const HTTPS = (value: string) => value.startsWith('https://') && !value.includes(' ');

/** A channel written as `@name`, `name`, a t.me link or a chat id, the way the server wants it:
 *  `@name` or the number. Null for anything else. */
export function chatOf(text: string): string | null {
	const value = text.trim();
	if (/^-?\d{6,}$/.test(value)) return value;
	const name = /^(?:@|(?:https:\/\/)?t\.me\/)?([A-Za-z][A-Za-z0-9_]{3,31})\/?$/.exec(value)?.[1];
	return name ? `@${name}` : null;
}

/** The server reads a clip from one Telegram post or plays a file directly. */
export function isVideo(text: string): boolean {
	const value = text.trim();
	return (
		/^https:\/\/t\.me\/(?:s\/)?[A-Za-z0-9_]{4,}\/\d+\/?$/.test(value) ||
		(HTTPS(value) && /\.(?:mp4|webm|gif)$/i.test(value.split('?')[0]))
	);
}

const COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Every problem in the draft, so the wizard can gate each step and the save button. */
export function validateDraft(draft: Draft): DraftErrors {
	const errors: DraftErrors = {};

	const url = draft.url.trim();
	if (!HTTPS(url) || !URL.canParse(url)) errors.url = 'eHttps';
	else {
		const { hostname, pathname } = new URL(url);
		// The form starts at `https://t.me/`; that alone is not a destination yet.
		if (!hostname.includes('.') || (hostname === 't.me' && pathname === '/')) errors.url = 'eHttps';
	}

	// Every text but the English one is optional as a whole; a half-filled one would ship broken.
	for (const lang of [...LANGS, 'ab'] as const) {
		if (lang !== 'en' && !isStarted(draft[lang])) continue;
		for (const field of TEXT_FIELDS) {
			const length = lengthOf(draft[lang][field]);
			if (!length) errors[`${lang}.${field}`] = 'eRequired';
			else if (length > LIMITS[field]) errors[`${lang}.${field}`] = 'eTooLong';
		}
	}
	// A variant that says the same as the main text tests nothing.
	if (
		hasAb(draft) &&
		TEXT_FIELDS.every((field) => draft.ab[field].trim() === draft.en[field].trim())
	)
		errors['ab.title'] = 'eSameVariant';

	if (draft.video.trim() && !isVideo(draft.video)) errors.video = 'eVideo';
	if (draft.taskChat.trim() && !chatOf(draft.taskChat)) errors.taskChat = 'eHandle';

	for (const key of ['background', 'color', 'accent'] as const) {
		if (!COLOUR.test(draft[key].trim())) errors[key] = 'eColour';
	}

	if (!Number.isInteger(draft.weight) || draft.weight < 1 || draft.weight > 10) {
		errors.weight = 'eWeight';
	}
	if (draft.start && draft.end) {
		const start = Date.parse(draft.start);
		const end = Date.parse(draft.end);
		if (!Number.isFinite(start) || !Number.isFinite(end)) errors.end = 'eDate';
		else if (end <= start) errors.end = 'eDateOrder';
	} else if (draft.end && Number.isNaN(Date.parse(draft.end))) {
		errors.end = 'eDate';
	}

	return errors;
}

/** Just the problems of one wizard step. */
export function stepErrors(draft: Draft, step: DraftStep): DraftErrors {
	const all = validateDraft(draft);
	return Object.fromEntries(
		Object.entries(all).filter(([field]) => STEP_FIELDS[step].includes(field))
	);
}
