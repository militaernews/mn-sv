import type { DocPart } from '../../docsSearch.js';
import { LEGAL_SLUGS, type LegalSection } from '../../legal.js';
import type { Lang } from '../../projects.js';
import { legalSections } from './legalSections.js';

const SOURCES: Record<Lang, Record<string, string>> = {
	de: import.meta.glob('../../legal/de/*.md', {
		query: '?raw',
		import: 'default',
		eager: true
	}) as Record<string, string>,
	en: import.meta.glob('../../legal/en/*.md', {
		query: '?raw',
		import: 'default',
		eager: true
	}) as Record<string, string>
};

/** Both languages of a document; they are shipped together so the language switch is instant. */
export function loadLegal(slug: string): Record<Lang, LegalSection[]> | undefined {
	const de = SOURCES.de[`../../legal/de/${slug}.md`];
	const en = SOURCES.en[`../../legal/en/${slug}.md`];
	return de && en ? { de: legalSections(de, en), en: legalSections(en) } : undefined;
}

/** Every section of every document in one language, for the search. */
export const legalParts = (lang: Lang): DocPart[] =>
	LEGAL_SLUGS.flatMap((slug) =>
		(loadLegal(slug)?.[lang] ?? []).map(({ id, title, text }) => ({ slug, id, title, text }))
	);
