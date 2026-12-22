/**
 * The docs pages, read from the markdown in `docs/site/{de,en}/`.
 *
 * This module bundles every markdown file, so import it from server code only
 * (`+page.server.ts`, `+server.ts`, `lib/server`). Browser code gets the page list
 * through page data and uses the helpers in `docsMeta.ts`.
 */
import type { Lang } from './projects.js';
import { docMeta, parseFrontmatter, readingMinutes, sortDocs, type DocMeta } from './docsMeta.js';

export type { DocMeta } from './docsMeta.js';

const glob = (files: Record<string, string>) =>
	Object.fromEntries(
		Object.entries(files).map(([path, source]) => [path.split('/').pop()!.slice(0, -3), source])
	);

/** Raw markdown per language and slug. */
export const DOC_SOURCES: Record<Lang, Record<string, string>> = {
	de: glob(
		import.meta.glob('../../../docs/site/de/*.md', {
			query: '?raw',
			import: 'default',
			eager: true
		}) as Record<string, string>
	),
	en: glob(
		import.meta.glob('../../../docs/site/en/*.md', {
			query: '?raw',
			import: 'default',
			eager: true
		}) as Record<string, string>
	)
};

/** Every page in reading order. A page needs both a German and an English file. */
export const DOCS: DocMeta[] = sortDocs(
	Object.keys(DOC_SOURCES.de)
		.filter((slug) => slug in DOC_SOURCES.en)
		.map((slug) => {
			const de = parseFrontmatter(DOC_SOURCES.de[slug]);
			const en = parseFrontmatter(DOC_SOURCES.en[slug]);
			return docMeta(slug, de.data, en.data, {
				de: readingMinutes(de.body),
				en: readingMinutes(en.body)
			});
		})
);
