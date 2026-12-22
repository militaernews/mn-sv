/**
 * Docs metadata that is safe to use anywhere (browser, server and tests).
 *
 * Every page is a markdown file in `docs/site/{de,en}/<slug>.md` that starts with a small
 * frontmatter block. The index groups pages by `section` and sorts them by `order`.
 */
import type { Lang } from './projects.js';

export type DocSectionId = 'start' | 'tools' | 'bots' | 'developers' | 'help';

/** Sections in reading order; their labels are the `docsSection*` messages. */
export const DOC_SECTIONS: readonly DocSectionId[] = [
	'start',
	'tools',
	'bots',
	'developers',
	'help'
];

/** Icons a page may name in its frontmatter (`icon:`); see DocIcon.svelte. */
export const DOC_ICONS = [
	'compass',
	'user',
	'gem',
	'newspaper',
	'scan-eye',
	'map',
	'chart',
	'search',
	'link',
	'send',
	'sparkles',
	'users',
	'bot',
	'plug',
	'help'
] as const;
export type DocIconName = (typeof DOC_ICONS)[number];

export interface DocText {
	name: string;
	summary: string;
}

export interface DocMeta {
	slug: string;
	href: string;
	section: DocSectionId;
	order: number;
	icon: DocIconName;
	text: Record<Lang, DocText>;
	/** Reading time in minutes */
	minutes: Record<Lang, number>;
	/** The tool this page is about, e.g. `/viz` */
	app?: string;
	/** The bot this page is about: avatar in static/img/bots and its Telegram username */
	bot?: { avatar: string; username: string };
}

/** Old slugs from the former handbook, mapped to their new page ('' is the index). */
export const DOC_REDIRECTS: Record<string, string> = {
	index: '',
	'ptb-mn': 'posting-bot',
	'ptb-mnchat': 'community-bot',
	'ptb-suggest': 'suggest-bot',
	// Short links and the converters are sections of their tools now.
	fwd: 'litfass',
	converters: 'socmed'
};

export const docHref = (slug: string) => (slug ? `/docs/${slug}` : '/docs');

/** Fields every page must set in its frontmatter. */
export const REQUIRED_FIELDS = ['title', 'description', 'section', 'order', 'icon'] as const;

/**
 * Split a markdown source into its frontmatter (flat `key: value` lines between `---`
 * fences) and the body. Values may be wrapped in single or double quotes.
 */
export function parseFrontmatter(source: string): { data: Record<string, string>; body: string } {
	const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	if (!match) return { data: {}, body: source };
	const data: Record<string, string> = {};
	for (const line of match[1].split(/\r?\n/)) {
		const pair = line.match(/^([a-z][\w-]*):\s*(.*)$/i);
		if (!pair) continue;
		data[pair[1]] = pair[2].trim().replace(/^(['"])(.*)\1$/, '$2');
	}
	return { data, body: source.slice(match[0].length) };
}

/** Minutes it takes to read a page, at 220 words a minute. Flowcharts are looked at, not read. */
export function readingMinutes(markdown: string): number {
	const text = markdown.replace(/```mermaid[\s\S]*?```/g, ' ').replace(/[#>*_`|-]+/g, ' ');
	return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 220));
}

/** Build one page's metadata from its German and English frontmatter. */
export function docMeta(
	slug: string,
	de: Record<string, string>,
	en: Record<string, string>,
	minutes: Record<Lang, number> = { de: 1, en: 1 }
): DocMeta {
	for (const field of REQUIRED_FIELDS) {
		if (!de[field] || !en[field]) throw new Error(`docs/${slug}: missing "${field}"`);
	}
	const section = de.section as DocSectionId;
	if (!DOC_SECTIONS.includes(section)) throw new Error(`docs/${slug}: unknown section`);
	const icon = de.icon as DocIconName;
	if (!DOC_ICONS.includes(icon)) throw new Error(`docs/${slug}: unknown icon`);
	return {
		slug,
		href: docHref(slug),
		section,
		order: Number(de.order),
		icon,
		text: {
			de: { name: de.title, summary: de.description },
			en: { name: en.title, summary: en.description }
		},
		minutes,
		...(de.app ? { app: de.app } : {}),
		...(de.bot ? { bot: { username: de.bot, avatar: de.avatar ?? '' } } : {})
	};
}

/** Pages in reading order: by section, then by `order`. */
export function sortDocs<T extends Pick<DocMeta, 'section' | 'order'>>(docs: T[]): T[] {
	return docs.toSorted(
		(a, b) => DOC_SECTIONS.indexOf(a.section) - DOC_SECTIONS.indexOf(b.section) || a.order - b.order
	);
}

/** Pages grouped by section, in reading order; empty sections are left out. */
export function groupDocs<T extends Pick<DocMeta, 'section' | 'order'>>(docs: T[]) {
	const sorted = sortDocs(docs);
	return DOC_SECTIONS.map((id) => ({
		id,
		docs: sorted.filter((doc) => doc.section === id)
	})).filter((group) => group.docs.length > 0);
}
