/** Cuts a legal text at its headings. Apart from the sources, so it can be tested. */
import { Marked, type Tokens } from 'marked';
import type { LegalSection } from '../../legal.js';

const marked = new Marked({
	gfm: true,
	renderer: {
		link({ href, tokens }: Tokens.Link) {
			const target = /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '';
			return `<a href="${href}"${target}>${this.parser.parseInline(tokens)}</a>`;
		}
	}
});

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
		html: marked.parse(body, { async: false }),
		text: body.replace(/^- /gm, '').replace(/\s+/g, ' '),
		...(/: TODO$/m.test(body) && { form: form(body) })
	}));
}

/** Lines the source only breaks for its width grow together again, and the blanks are empty. */
const form = (body: string) =>
	body.replace(/([^\n])\n(?![\n-])/g, '$1 ').replace(/: TODO$/gm, ': ');
