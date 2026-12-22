/** Pure helpers for the socmed toolkit: tool kinds, URL building and search. */
import type { OperatorId } from './operators.js';
import type { ToolkitPage, ToolkitTool } from './types.js';

export type ToolKind = 'search' | 'link' | 'bookmarklet';

export function toolKind(tool: ToolkitTool): ToolKind {
	if (tool.fields?.length) return 'search';
	return tool.bookmarklet ? 'bookmarklet' : 'link';
}

/** Fill a tool's `{field}` placeholders with URL-encoded values. */
export function buildToolUrl(tool: ToolkitTool, values: Record<string, string>): string {
	let url = tool.url ?? '';
	for (const field of tool.fields ?? []) {
		url = url.replaceAll(`{${field.name}}`, encodeURIComponent((values[field.name] ?? '').trim()));
	}
	return url;
}

/** Stable anchor id for a tool on its page. */
export function toolAnchor(sectionIndex: number, toolIndex: number): string {
	return `tool-${sectionIndex}-${toolIndex}`;
}

/** Path of a toolkit page; ids such as `G+Link` are encoded. */
export const pagePath = (page: Pick<ToolkitPage, 'id'>) => `/socmed/${encodeURIComponent(page.id)}`;

const normalise = (text: string) => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');

/** Does a tool match every word of the query (label, section, page or field names)? */
export function toolMatches(words: string[], haystack: string): boolean {
	const text = normalise(haystack);
	return words.every((word) => text.includes(word));
}

export const queryWords = (query: string) => normalise(query).split(/\s+/).filter(Boolean);

export interface ToolHit {
	/** Stays the same when tools are added or moved, so it can be remembered. */
	id: string;
	page: ToolkitPage;
	section: string;
	sectionIndex: number;
	toolIndex: number;
	tool: ToolkitTool;
}

const slug = (text: string) =>
	normalise(text)
		.replace(/[^\p{L}\p{N}]+/gu, '-')
		.replace(/^-|-$/g, '');

/** Every tool of the pages in reading order. */
export function allTools(pages: ToolkitPage[]): ToolHit[] {
	return pages.flatMap((page) =>
		page.sections.flatMap((section, sectionIndex) =>
			section.tools.map((tool, toolIndex) => ({
				id: `${page.id}/${slug(section.title)}/${slug(tool.label)}`.toLowerCase(),
				page,
				section: section.title,
				sectionIndex,
				toolIndex,
				tool
			}))
		)
	);
}

/** The page and, where there are several, the section a tool belongs to. */
export const toolContext = (hit: ToolHit) =>
	hit.page.sections.length > 1 ? `${hit.page.title} · ${hit.section}` : hit.page.title;

/**
 * Find tools across all pages. Label matches rank before matches on context only.
 * @param also further words for a tool, e.g. in another language; matched from their start
 */
export function searchToolkit(
	pages: ToolkitPage[],
	query: string,
	also?: (hit: ToolHit) => string
): ToolHit[] {
	const words = queryWords(query);
	if (!words.length) return [];
	const strong: ToolHit[] = [];
	const weak: ToolHit[] = [];
	for (const hit of allTools(pages)) {
		const { page, section, tool } = hit;
		const label = normalise(tool.label);
		const context = normalise(
			[
				page.title,
				section,
				...(tool.fields ?? []).map((field) => field.placeholder),
				toolKind(tool)
			].join(' ')
		);
		const more = also ? normalise(also(hit)).split(/[^\p{L}\p{N}]+/u) : [];
		const rest = words.filter((word) => !more.some((other) => other.startsWith(word)));
		if (!toolMatches(rest, `${label} ${context}`)) continue;
		(toolMatches(words, label) ? strong : weak).push(hit);
	}
	return [...strong, ...weak];
}

export interface QuickPlatform {
	id: string;
	label: string;
	scope: string;
	/** The platform's own search, where it has one with an address. */
	own?: string;
}

/** Platforms the quick search can scope a Google query to. */
export const QUICK_PLATFORMS: QuickPlatform[] = [
	{
		id: 'x',
		label: 'X (Twitter)',
		scope: '(site:x.com OR site:twitter.com)',
		own: 'https://x.com/search?q={q}&f=live'
	},
	{ id: 'telegram', label: 'Telegram', scope: 'site:t.me' },
	{
		id: 'facebook',
		label: 'Facebook',
		scope: 'site:facebook.com',
		own: 'https://www.facebook.com/search/top/?q={q}'
	},
	{
		id: 'instagram',
		label: 'Instagram',
		scope: 'site:instagram.com',
		own: 'https://www.instagram.com/explore/search/keyword/?q={q}'
	},
	{
		id: 'tiktok',
		label: 'TikTok',
		scope: 'site:tiktok.com',
		own: 'https://www.tiktok.com/search?q={q}'
	},
	{
		id: 'youtube',
		label: 'YouTube',
		scope: 'site:youtube.com',
		own: 'https://www.youtube.com/results?search_query={q}'
	},
	{
		id: 'reddit',
		label: 'Reddit',
		scope: 'site:reddit.com',
		own: 'https://www.reddit.com/search/?q={q}'
	},
	{ id: 'web', label: 'Web', scope: '' }
];

export const DEFAULT_QUICK_PLATFORM = 'x';

/** What narrows the quick search down. Dates are YYYY-MM-DD. */
export interface QuickRefine {
	exact?: boolean;
	without?: string;
	after?: string;
	before?: string;
	filetype?: string;
}

export interface QueryToken {
	text: string;
	operator?: OperatorId;
}

/** The query piece by piece, so the page can say what each piece does. */
export function quickTokens(
	term: string,
	platformId: string,
	refine: QuickRefine = {}
): QueryToken[] {
	const text = term.trim();
	if (!text) return [];
	const quoted = /^".*"$/.test(text);
	const tokens: QueryToken[] = [
		refine.exact && !quoted
			? { text: `"${text.replaceAll('"', '')}"`, operator: 'exact' }
			: { text, operator: quoted ? 'exact' : undefined }
	];
	for (const word of (refine.without ?? '').split(/[\s,]+/).filter(Boolean))
		tokens.push({ text: `-${word.replace(/^-+/, '')}`, operator: 'without' });
	if (refine.after) tokens.push({ text: `after:${refine.after}`, operator: 'after' });
	if (refine.before) tokens.push({ text: `before:${refine.before}`, operator: 'before' });
	if (refine.filetype) tokens.push({ text: `filetype:${refine.filetype}`, operator: 'filetype' });
	const scope = QUICK_PLATFORMS.find((item) => item.id === platformId)?.scope;
	if (scope) tokens.push({ text: scope, operator: 'site' });
	return tokens;
}

/** Google search URL for a term scoped to one platform; empty when there is no term. */
export function quickSearchUrl(term: string, platformId: string, refine?: QuickRefine): string {
	const query = quickTokens(term, platformId, refine)
		.map((token) => token.text)
		.join(' ');
	return query && `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

/** The same term in the platform's own search. X has its own words for dates. */
export function ownSearchUrl(term: string, platformId: string, refine: QuickRefine = {}): string {
	const own = QUICK_PLATFORMS.find((item) => item.id === platformId)?.own;
	if (!own) return '';
	const tokens = quickTokens(term, '', { ...refine, filetype: undefined }).flatMap((token) => {
		if (token.operator === 'after' || token.operator === 'before') {
			const word = token.operator === 'after' ? 'since:' : 'until:';
			return platformId === 'x' ? token.text.replace(/^\w+:/, word) : [];
		}
		return token.text;
	});
	return tokens.length ? own.replace('{q}', encodeURIComponent(tokens.join(' '))) : '';
}
