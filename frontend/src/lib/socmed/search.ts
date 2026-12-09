/** Pure helpers for the socmed toolkit: tool kinds, URL building and search. */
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

/** Total number of tools on a page. */
export const toolCount = (page: ToolkitPage) =>
	page.sections.reduce((sum, section) => sum + section.tools.length, 0);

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
	page: ToolkitPage;
	section: string;
	sectionIndex: number;
	toolIndex: number;
	tool: ToolkitTool;
}

/** Find tools across all pages. Label matches rank before matches on context only. */
export function searchToolkit(pages: ToolkitPage[], query: string): ToolHit[] {
	const words = queryWords(query);
	if (!words.length) return [];
	const strong: ToolHit[] = [];
	const weak: ToolHit[] = [];
	for (const page of pages) {
		page.sections.forEach((section, sectionIndex) => {
			section.tools.forEach((tool, toolIndex) => {
				const label = normalise(tool.label);
				const context = normalise(
					[
						page.title,
						section.title,
						...(tool.fields ?? []).map((field) => field.placeholder),
						toolKind(tool)
					].join(' ')
				);
				if (!toolMatches(words, `${label} ${context}`)) return;
				const hit = { page, section: section.title, sectionIndex, toolIndex, tool };
				(toolMatches(words, label) ? strong : weak).push(hit);
			});
		});
	}
	return [...strong, ...weak];
}

export interface QuickPlatform {
	id: string;
	label: string;
	scope: string;
}

/** Platforms the quick search can scope a Google query to. */
export const QUICK_PLATFORMS: QuickPlatform[] = [
	{ id: 'x', label: 'X / Twitter', scope: '(site:x.com OR site:twitter.com)' },
	{ id: 'telegram', label: 'Telegram', scope: 'site:t.me' },
	{ id: 'facebook', label: 'Facebook', scope: 'site:facebook.com' },
	{ id: 'instagram', label: 'Instagram', scope: 'site:instagram.com' },
	{ id: 'tiktok', label: 'TikTok', scope: 'site:tiktok.com' },
	{ id: 'youtube', label: 'YouTube', scope: 'site:youtube.com' },
	{ id: 'reddit', label: 'Reddit', scope: 'site:reddit.com' },
	{ id: 'web', label: 'Web', scope: '' }
];

export const DEFAULT_QUICK_PLATFORM = 'x';

/** Google search URL for a term scoped to one platform; empty when there is no term. */
export function quickSearchUrl(term: string, platformId: string): string {
	const text = term.trim();
	if (!text) return '';
	const scope = QUICK_PLATFORMS.find((item) => item.id === platformId)?.scope ?? '';
	return `https://www.google.com/search?q=${encodeURIComponent(`${text} ${scope}`.trim())}`;
}
