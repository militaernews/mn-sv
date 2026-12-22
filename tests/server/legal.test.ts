/** The legal texts as sections with addresses of their own. */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'bun:test';
import { searchParts } from '#lib/docsSearch.js';
import { isUnfinished, LEGAL_SLUGS } from '#lib/legal.js';
import { legalSections } from '#lib/server/content/legalSections.js';

const source = (lang: string, slug: string) =>
	readFileSync(`frontend/src/lib/legal/${lang}/${slug}.md`, 'utf8');
const both = (slug: string) => {
	const en = source('en', slug);
	return { en: legalSections(en), de: legalSections(source('de', slug), en) };
};

describe('legal texts', () => {
	test('every section has the same address in both languages', () => {
		for (const slug of LEGAL_SLUGS) {
			const { en, de } = both(slug);
			expect(en.length, slug).toBeGreaterThan(3);
			expect(de.map(({ id }) => id)).toEqual(en.map(({ id }) => id));
			expect(new Set(en.map(({ id }) => id)).size, slug).toBe(en.length);
		}
	});

	test('nothing of a text gets lost', () => {
		const squeeze = (text: string) => text.replace(/^(## |- )/gm, '').replace(/\s+/g, '');
		for (const slug of LEGAL_SLUGS)
			for (const lang of ['de', 'en'] as const) {
				const parts = both(slug)[lang].map(({ title, text }) => title + text);
				expect(squeeze(parts.join(''))).toBe(squeeze(source(lang, slug)));
			}
	});

	test('only the withdrawal has a form, with blanks to fill in', () => {
		for (const slug of LEGAL_SLUGS)
			for (const sections of Object.values(both(slug))) {
				const forms = sections.flatMap(({ form }) => form ?? []);
				expect(forms.length, slug).toBe(slug === 'withdrawal' ? 1 : 0);
				for (const form of forms) {
					expect(form).not.toContain('TODO');
					expect(form.split('\n').filter((line) => line.startsWith('- '))).toHaveLength(4);
				}
			}
	});

	test('tells missing details of the operator from the blanks of a form', () => {
		const text = (body: string) => legalSections(`## Title\n\n${body}\n`);
		expect(isUnfinished(text('Responsible is TODO: name'))).toBe(true);
		expect(isUnfinished(text('- Signature: TODO'))).toBe(false);
	});

	test('the search leads to the section', () => {
		const parts = both('privacy').en.map(({ id, title, text }) => ({
			slug: 'privacy',
			id,
			title,
			text
		}));
		expect(searchParts(parts, 'cookies', 8, '/legal')[0].href).toBe(
			'/legal/privacy#no-advertising-trackers'
		);
	});
});
