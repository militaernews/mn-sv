/** Channel classification: the editors' category and official flag, and the
 * automated profile the data API's analysis job derives from recent posts
 * (suggested category and official flag, topics, usual languages, an automated
 * factuality score). Editors' values always win over suggestions; the
 * automated factuality score is shown apart from the editorial reliability
 * score and never replaces it. Shared by server and browser. */
import { m } from '#lib/paraglide/messages.js';

/** Primary categories. Keep in sync with the data API's
 * `backend/rust/crates/data-api/src/analysis/prompt.rs`. */
export const CATEGORIES = [
	'news',
	'media',
	'milblog',
	'osint',
	'analysis',
	'aggregator',
	'government',
	'public_figure',
	'memes',
	'other'
] as const;
export type Category = (typeof CATEGORIES)[number];

export function isCategory(value: unknown): value is Category {
	return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}

export function categoryLabel(category: Category): string {
	const labels: Record<Category, () => string> = {
		news: m.nmCategoryNews,
		media: m.nmCategoryMedia,
		milblog: m.nmCategoryMilblog,
		osint: m.nmCategoryOsint,
		analysis: m.nmCategoryAnalysis,
		aggregator: m.nmCategoryAggregator,
		government: m.nmCategoryGovernment,
		public_figure: m.nmCategoryPublicFigure,
		memes: m.nmCategoryMemes,
		other: m.nmCategoryOther
	};
	return labels[category]();
}

/** The analysis fields of a source row, as the data API returns them. */
export interface AnalysisRow {
	category?: string | null;
	official?: boolean | null;
	suggestedCategory?: string | null;
	suggestedOfficial?: boolean | null;
	topics?: unknown;
	postLanguages?: unknown;
	factuality?: number | string | null;
	factualityNote?: string | null;
	analysisModel?: string | null;
	analysedAt?: string | null;
	originalName?: string | null;
	channelName?: string | null;
	displayName?: string | null;
}

/** The category shown: the editors' one, else the suggestion. */
export function effectiveCategory(
	row: AnalysisRow
): { value: Category; automated: boolean } | null {
	if (isCategory(row.category)) return { value: row.category, automated: false };
	if (isCategory(row.suggestedCategory)) return { value: row.suggestedCategory, automated: true };
	return null;
}

/** Whether the channel is an official account: the editors' decision, else the suggestion. */
export function isOfficial(row: AnalysisRow): boolean {
	if (typeof row.official === 'boolean') return row.official;
	return row.suggestedOfficial === true;
}

/** A detected language with its share of the channel's recent posts, 0–1. */
export interface PostLanguage {
	code: string;
	share: number;
}

function parsed(value: unknown): unknown {
	if (typeof value !== 'string') return value;
	try {
		return JSON.parse(value);
	} catch {
		return null;
	}
}

export function postLanguages(value: unknown): PostLanguage[] {
	const list = parsed(value);
	if (!Array.isArray(list)) return [];
	return list
		.map((item) => ({ code: String(item?.code ?? ''), share: Number(item?.share) }))
		.filter((item) => /^[a-z]{2,3}$/.test(item.code) && Number.isFinite(item.share));
}

export function topicsOf(value: unknown): string[] {
	const list = parsed(value);
	if (!Array.isArray(list)) return [];
	return list
		.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
		.map((item) => item.trim())
		.slice(0, 5);
}

const languageNames = new Map<string, Intl.DisplayNames | null>();

/** "uk" → "Ukrainian" (in `locale`); the code itself when the browser has no name. */
export function languageName(code: string, locale: string): string {
	if (!languageNames.has(locale)) {
		try {
			languageNames.set(locale, new Intl.DisplayNames([locale], { type: 'language' }));
		} catch {
			languageNames.set(locale, null);
		}
	}
	try {
		return languageNames.get(locale)?.of(code) ?? code;
	} catch {
		return code;
	}
}

/** The automated factuality score, 1 (often false) to 5 (consistently factual), or null. */
export function factualityScore(value: unknown): number | null {
	const number = Number(value);
	return value != null && value !== '' && Number.isInteger(number) && number >= 1 && number <= 5
		? number
		: null;
}

/** True when `text` has a letter outside the Latin script (Cyrillic, Arabic …).
 * Digits, punctuation, emoji and "fancy" mathematical Latin letters are fine. */
export function hasNonLatin(text: string | null | undefined): boolean {
	return /(?![\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}])\p{L}/u.test(text ?? '');
}

/** Everything the channel page shows about a channel's classification. Public. */
export interface ChannelProfile {
	category: { value: Category; automated: boolean } | null;
	official: boolean;
	/** True when the official mark comes from the automated suggestion. */
	officialAutomated: boolean;
	/** The channel's own title on Telegram, when the site shows another name. */
	originalTitle: string | null;
	topics: string[];
	languages: PostLanguage[];
	factuality: {
		score: number;
		note: string | null;
		model: string | null;
		at: string | null;
	} | null;
}

export function channelProfile(row: AnalysisRow, shownName: string): ChannelProfile {
	const score = factualityScore(row.factuality);
	const title = row.channelName?.trim() || null;
	const official = isOfficial(row);
	return {
		category: effectiveCategory(row),
		official,
		officialAutomated: official && typeof row.official !== 'boolean',
		originalTitle: title && title !== shownName.trim() ? title : null,
		topics: topicsOf(row.topics),
		languages: postLanguages(row.postLanguages),
		factuality: score
			? {
					score,
					note: row.factualityNote?.trim() || null,
					model: row.analysisModel?.trim() || null,
					at: row.analysedAt ?? null
				}
			: null
	};
}
