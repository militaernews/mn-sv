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
import {
	codeText,
	escapeHtml as escape,
	escapeText,
	htmlText,
	markHardBreaks,
	restoreHardBreaks,
	unescapeHtml
} from './markdown.js';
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

const plain = (text: string) =>
	text
		.replace(/[*_`]/g, '')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.trim();

const slugify = (text: string) =>
	text
		.toLowerCase()
		.replace(/ß/g, 'ss')
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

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
	const html = Bun.markdown.render(
		markHardBreaks(source),
		{
			heading(children, { level }) {
				const depth = level as 1 | 2 | 3 | 4 | 5 | 6;
				const label = plain(htmlText(children));
				let id = slugify(label) || (lang === 'de' ? 'abschnitt' : 'section');
				while (used.has(id)) id += '-';
				used.add(id);
				if (depth === 2 || depth === 3) toc.push({ id, text: label, depth });
				const anchor =
					depth <= 3
						? ` <a class="heading-anchor" href="#${id}" aria-label="${escape(`${text.anchor}: ${label}`)}">#</a>`
						: '';
				return `<h${depth} id="${id}">${children}${anchor}</h${depth}>\n`;
			},
			paragraph(children) {
				// A paragraph that holds only an image becomes a bare figure (no <p> around it)
				if (
					children.startsWith('<figure class="figure">') &&
					children.indexOf('</figure>') === children.length - '</figure>'.length
				)
					return `${children}\n`;
				return `<p>${children}</p>\n`;
			},
			blockquote(children) {
				const match = children.match(/^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/);
				if (!match) return `<blockquote>${children}</blockquote>\n`;
				const kind = CALLOUTS[match[1] as keyof typeof CALLOUTS];
				const rest = `<p>${children.slice(match[0].length)}`.replace(/^<p><\/p>\n?/, '');
				return `<aside class="callout callout-${kind}" role="note"><p class="callout-title">${text[kind]}</p>${rest}</aside>\n`;
			},
			code(children, meta) {
				const code = codeText(children);
				const language = meta?.language;
				if (language === 'mermaid') {
					return `<pre class="diagram" data-mermaid="${escape(code)}">${escape(code)}</pre>\n`;
				}
				const name = (language ?? '').split(/\s/)[0];
				const tag = name ? ` data-lang="${escape(name)}"` : '';
				return `<div class="code-block"${tag}><pre><code class="hljs">${highlight(code, name)}</code></pre></div>\n`;
			},
			link(children, meta) {
				const href = rewrite(meta.href);
				const external = /^https?:/.test(href);
				const extra = external ? ' target="_blank" rel="noopener"' : '';
				const hint = meta.title ? ` title="${escape(meta.title)}"` : '';
				return `<a href="${escape(href)}"${hint}${extra}>${children}</a>`;
			},
			image(children, meta) {
				const href = rewrite(meta.src);
				const alt = htmlText(children);
				const caption = meta.title ? `<figcaption>${escape(meta.title)}</figcaption>` : '';
				// width/height let the browser reserve the box before the image loads.
				const size = imageSize(href);
				const dims = size ? ` width="${size.width}" height="${size.height}"` : '';
				return `<figure class="figure"><img src="${escape(href)}" alt="${escape(alt)}"${dims} loading="lazy" decoding="async">${caption}</figure>`;
			},
			list(children, meta) {
				const tag = meta.ordered ? 'ol' : 'ul';
				const start =
					meta.ordered && meta.start && meta.start !== 1 ? ` start="${meta.start}"` : '';
				return `<${tag}${start}>\n${children}</${tag}>\n`;
			},
			listItem(children, meta) {
				const box =
					meta.checked === undefined
						? ''
						: `<input type="checkbox" disabled${meta.checked ? ' checked' : ''}> `;
				return `<li>${box}${children}</li>\n`;
			},
			table(children) {
				return `<div class="table-wrap" tabindex="0"><table>\n${children}</table></div>\n`;
			},
			thead(children) {
				return `<thead>\n${children}</thead>\n`;
			},
			tbody(children) {
				return `<tbody>${children}</tbody>`;
			},
			tr(children) {
				return `<tr>\n${children}</tr>\n`;
			},
			th(children, meta) {
				const align = meta?.align ? ` align="${meta.align}"` : '';
				return `<th${align}>${children}</th>\n`;
			},
			td(children, meta) {
				const align = meta?.align ? ` align="${meta.align}"` : '';
				return `<td${align}>${children}</td>\n`;
			},
			hr() {
				return '<hr>\n';
			},
			html(children) {
				return unescapeHtml(children);
			},
			strong(children) {
				return `<strong>${children}</strong>`;
			},
			emphasis(children) {
				return `<em>${children}</em>`;
			},
			strikethrough(children) {
				return `<del>${children}</del>`;
			},
			codespan(children) {
				return `<code>${children}</code>`;
			},
			text(value) {
				return escapeText(value);
			}
		},
		{ tables: true, strikethrough: true, tasklists: true, autolinks: true }
	);
	return { html: restoreHardBreaks(html), toc };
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
