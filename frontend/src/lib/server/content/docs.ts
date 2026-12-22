import { Marked, type Tokens } from 'marked';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import yaml from 'highlight.js/lib/languages/yaml';
import rust from 'highlight.js/lib/languages/rust';
import sql from 'highlight.js/lib/languages/sql';
import { DOC_SOURCES, DOCS, type DocMeta } from '../../docs.js';
import { imageSize } from './imageSize.js';
import { parseFrontmatter } from '../../docsMeta.js';
import { m } from '../../paraglide/messages.js';
import type { Lang } from '../../projects.js';
import type { DocPart } from '../../docsSearch.js';

// Only the languages the docs use, so the build stays small. Pages are prerendered, so
// highlighting happens once at build time and ships no script.
for (const [name, language] of Object.entries({
	bash,
	json,
	python,
	typescript,
	xml,
	css,
	yaml,
	rust,
	sql
}))
	hljs.registerLanguage(name, language);
hljs.registerAliases(['sh', 'shell', 'console'], { languageName: 'bash' });
hljs.registerAliases(['ts', 'js', 'javascript'], { languageName: 'typescript' });
hljs.registerAliases(['html', 'svelte'], { languageName: 'xml' });
hljs.registerAliases(['py'], { languageName: 'python' });
hljs.registerAliases(['yml'], { languageName: 'yaml' });

/** Highlighted HTML for a code block, or the escaped text for unknown languages. */
export function highlight(code: string, language: string): string {
	if (language && hljs.getLanguage(language))
		return hljs.highlight(code, { language, ignoreIllegals: true }).value;
	return escape(code);
}

const escape = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slugify = (text: string) =>
	text
		.toLowerCase()
		.replace(/ß/g, 'ss')
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

const plain = (text: string) =>
	text
		.replace(/[*_`]/g, '')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.trim();

/** Links between pages are written as `other-page.md`; images as `assets/<file>`. */
function rewrite(href: string) {
	if (/^[a-z]+:/i.test(href) || href.startsWith('#') || href.startsWith('/')) return href;
	const [path, hash] = href.split('#');
	const anchor = hash ? `#${hash}` : '';
	if (path.startsWith('assets/')) return `/docs/${path.slice('assets/'.length)}`;
	if (path.endsWith('.md')) return `/docs/${path.slice(0, -3)}${anchor}`;
	return href;
}

const CALLOUTS = {
	NOTE: 'note',
	TIP: 'tip',
	IMPORTANT: 'warning',
	WARNING: 'warning',
	CAUTION: 'warning'
} as const;

function labels(lang: Lang) {
	const locale = { locale: lang };
	return {
		anchor: m.docsAnchor({}, locale),
		note: m.docsCalloutNote({}, locale),
		tip: m.docsCalloutTip({}, locale),
		warning: m.docsCalloutWarning({}, locale)
	};
}

export interface TocEntry {
	id: string;
	text: string;
	depth: 2 | 3;
}

function render(source: string, lang: Lang) {
	const text = labels(lang);
	const toc: TocEntry[] = [];
	const used = new Set<string>();
	const marked = new Marked({
		gfm: true,
		walkTokens(token) {
			if (token.type === 'link' || token.type === 'image') token.href = rewrite(token.href);
		},
		renderer: {
			heading({ tokens, depth, text: raw }: Tokens.Heading) {
				const label = plain(raw);
				let id = slugify(label) || (lang === 'de' ? 'abschnitt' : 'section');
				while (used.has(id)) id += '-';
				used.add(id);
				if (depth === 2 || depth === 3) toc.push({ id, text: label, depth });
				const anchor =
					depth <= 3
						? ` <a class="heading-anchor" href="#${id}" aria-label="${escape(`${text.anchor}: ${label}`)}">#</a>`
						: '';
				return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}${anchor}</h${depth}>\n`;
			},
			link({ href, title, tokens }: Tokens.Link) {
				const external = /^https?:/.test(href);
				const extra = external ? ' target="_blank" rel="noopener"' : '';
				const hint = title ? ` title="${escape(title)}"` : '';
				return `<a href="${escape(href)}"${hint}${extra}>${this.parser.parseInline(tokens)}</a>`;
			},
			image({ href, title, text: alt }: Tokens.Image) {
				const caption = title ? `<figcaption>${escape(title)}</figcaption>` : '';
				// width/height let the browser reserve the box before the image loads.
				const size = imageSize(href);
				const dims = size ? ` width="${size.width}" height="${size.height}"` : '';
				return `<figure class="figure"><img src="${escape(href)}" alt="${escape(alt)}"${dims} loading="lazy" decoding="async">${caption}</figure>`;
			},
			paragraph({ tokens }: Tokens.Paragraph) {
				// A paragraph that holds only an image becomes a bare figure (no <p> around it)
				if (tokens.length === 1 && tokens[0].type === 'image') {
					return `${this.parser.parseInline(tokens)}\n`;
				}
				return `<p>${this.parser.parseInline(tokens)}</p>\n`;
			},
			blockquote({ tokens }: Tokens.Blockquote) {
				const body = this.parser.parse(tokens);
				const match = body.match(/^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/);
				if (!match) return `<blockquote>${body}</blockquote>\n`;
				const kind = CALLOUTS[match[1] as keyof typeof CALLOUTS];
				const rest = `<p>${body.slice(match[0].length)}`.replace(/^<p><\/p>\n?/, '');
				return `<aside class="callout callout-${kind}" role="note"><p class="callout-title">${text[kind]}</p>${rest}</aside>\n`;
			},
			code({ text: code, lang: language }: Tokens.Code) {
				if (language === 'mermaid') {
					return `<pre class="diagram" data-mermaid="${escape(code)}">${escape(code)}</pre>\n`;
				}
				const name = (language ?? '').split(/\s/)[0];
				const tag = name ? ` data-lang="${escape(name)}"` : '';
				return `<div class="code-block"${tag}><pre><code class="hljs">${highlight(code, name)}</code></pre></div>\n`;
			}
		}
	});
	const html = (marked.parse(source, { async: false }) as string)
		.replace(/<table>/g, '<div class="table-wrap" tabindex="0"><table>')
		.replace(/<\/table>/g, '</table></div>');
	return { html, toc };
}

export interface Doc extends DocMeta {
	lang: Lang;
	title: string;
	description: string;
	html: string;
	toc: TocEntry[];
}

/** One page in one language. */
export function loadDoc(slug: string, lang: Lang): Doc | undefined {
	const meta = DOCS.find((doc) => doc.slug === slug);
	const source = DOC_SOURCES[lang][slug];
	if (!meta || source === undefined) return undefined;
	const { body } = parseFrontmatter(source);
	return {
		...meta,
		lang,
		title: meta.text[lang].name,
		description: meta.text[lang].summary,
		...render(body, lang)
	};
}

/** Both languages of a page; they are shipped together so the language switch is instant. */
export function loadDocs(slug: string): Record<Lang, Doc> | undefined {
	const de = loadDoc(slug, 'de');
	const en = loadDoc(slug, 'en');
	return de && en ? { de, en } : undefined;
}

const ENTITIES: Record<string, string> = {
	'&amp;': '&',
	'&lt;': '<',
	'&gt;': '>',
	'&quot;': '"',
	'&#39;': "'"
};

/** The words of rendered HTML, without tags. */
const words = (html: string) =>
	html
		.replace(/<a class="heading-anchor"[\s\S]*?<\/a>/g, '')
		.replace(/<\/t[dh]>/g, ' · ')
		// Words of neighbouring blocks must not grow together; words inside a line must not
		// be torn apart ("<strong>Tags</strong>.").
		.replace(/<\/?(?:p|li|ul|ol|h\d|t[dhr]|div|pre|aside|figure|figcaption|br)\b[^>]*>/g, ' ')
		.replace(/<[^>]+>/g, '')
		.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity])
		.replace(/\s+/g, ' ')
		.trim();

/** Every guide cut at its headings, as plain text for the search. */
export function docParts(lang: Lang): DocPart[] {
	return DOCS.flatMap(({ slug }) => {
		const doc = loadDoc(slug, lang);
		if (!doc) return [];
		// The source of a flowchart is no text for readers.
		const html = doc.html.replace(/<pre class="diagram"[\s\S]*?<\/pre>/g, '');
		const parts = html.split(/(?=<h[23] id=")/).map((piece) => {
			const heading = piece.match(/^<h[23] id="([^"]+)">([\s\S]*?)<\/h[23]>/);
			return heading
				? {
						slug,
						id: heading[1],
						title: words(heading[2]),
						text: words(piece.slice(heading[0].length))
					}
				: { slug, id: '', title: doc.title, text: words(piece) };
		});
		// A heading that only groups the ones below it has nothing to read.
		return parts.filter((part) => part.text);
	});
}

/** The page list for navigation, without any page bodies. */
export const docNav = (): DocMeta[] => DOCS;
