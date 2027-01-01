/** Cuts a legal text at its headings. Apart from the sources, so it can be tested. */
import type { LegalSection } from '../../legal.js';
import {
	codeText,
	escapeHtml as escape,
	escapeText,
	htmlText,
	markHardBreaks,
	restoreHardBreaks,
	unescapeHtml
} from './markdown.js';

const callbacks = {
	paragraph: (children: string) => `<p>${children}</p>\n`,
	blockquote: (children: string) => `<blockquote>\n${children}</blockquote>\n`,
	code: (children: string) => {
		const code = codeText(children);
		return `<pre><code>${escapeText(code)}</code></pre>\n`;
	},
	list: (children: string, meta: { ordered: boolean; start?: number }) => {
		const tag = meta.ordered ? 'ol' : 'ul';
		const start = meta.ordered && meta.start && meta.start !== 1 ? ` start="${meta.start}"` : '';
		return `<${tag}${start}>\n${children}</${tag}>\n`;
	},
	listItem: (children: string, meta: { checked?: boolean }) => {
		const box =
			meta.checked === undefined
				? ''
				: `<input type="checkbox" disabled${meta.checked ? ' checked' : ''}> `;
		return `<li>${box}${children}</li>\n`;
	},
	table: (children: string) => `<table>\n${children}</table>\n`,
	thead: (children: string) => `<thead>\n${children}</thead>\n`,
	tbody: (children: string) => `<tbody>${children}</tbody>`,
	tr: (children: string) => `<tr>\n${children}</tr>\n`,
	th: (children: string, meta?: { align?: string }) =>
		`<th${meta?.align ? ` align="${meta.align}"` : ''}>${children}</th>\n`,
	td: (children: string, meta?: { align?: string }) =>
		`<td${meta?.align ? ` align="${meta.align}"` : ''}>${children}</td>\n`,
	hr: () => '<hr>\n',
	html: (children: string) => unescapeHtml(children),
	strong: (children: string) => `<strong>${children}</strong>`,
	emphasis: (children: string) => `<em>${children}</em>`,
	strikethrough: (children: string) => `<del>${children}</del>`,
	link: (children: string, meta: { href: string; title?: string }) => {
		const target = /^https?:/.test(meta.href) ? ' target="_blank" rel="noopener"' : '';
		const title = meta.title ? ` title="${escape(meta.title)}"` : '';
		return `<a href="${escape(meta.href)}"${title}${target}>${children}</a>`;
	},
	image: (children: string, meta: { src: string; title?: string }) => {
		const alt = htmlText(children);
		const title = meta.title ? ` title="${escape(meta.title)}"` : '';
		return `<img src="${escape(meta.src)}" alt="${escape(alt)}"${title}>`;
	},
	codespan: (children: string) => `<code>${children}</code>`,
	text: (value: string) => escapeText(value)
};

const slugify = (title: string) =>
	title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

const pieces = (source: string) =>
	source
		.split(/^## /m)
		.slice(1)
		.map((piece) => {
			const end = piece.indexOf('\n');
			return { title: piece.slice(0, end).trim(), body: piece.slice(end).trim() };
		});

/** `names` is the text whose headings give the addresses: the English one, for both languages. */
export function legalSections(source: string, names = source): LegalSection[] {
	const ids = pieces(names).map(({ title }) => slugify(title));
	return pieces(source).map(({ title, body }, index) => ({
		id: ids[index] ?? slugify(title),
		title,
		html: restoreHardBreaks(
			Bun.markdown.render(markHardBreaks(body), callbacks, {
				tables: true,
				strikethrough: true,
				tasklists: true,
				autolinks: true
			})
		),
		text: body.replace(/^- /gm, '').replace(/\s+/g, ' '),
		...(/: TODO$/m.test(body) && { form: form(body) })
	}));
}

/** Lines the source only breaks for its width grow together again, and the blanks are empty. */
const form = (body: string) =>
	body.replace(/([^\n])\n(?![\n-])/g, '$1 ').replace(/: TODO$/gm, ': ');
