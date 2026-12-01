/** The docs content in docs/site/{de,en}: both languages, valid frontmatter and working links. */
import { describe, expect, test } from 'bun:test';
import { Glob } from 'bun';
import { readFileSync } from 'node:fs';
import {
	DOC_REDIRECTS,
	DOC_SECTIONS,
	docMeta,
	groupDocs,
	parseFrontmatter,
	sortDocs
} from '#lib/docsMeta.js';

const ROOT = new URL('../..', import.meta.url).pathname;
const slugs = (lang: 'de' | 'en') =>
	[...new Glob('*.md').scanSync({ cwd: `${ROOT}docs/site/${lang}` })]
		.map((file) => file.slice(0, -3))
		.sort();
const read = (lang: 'de' | 'en', slug: string) =>
	readFileSync(`${ROOT}docs/site/${lang}/${slug}.md`, 'utf8');

const DE = slugs('de');
const EN = slugs('en');

describe('docs content', () => {
	test('every German page has an English counterpart with the same slug', () => {
		expect(DE.length).toBeGreaterThan(5);
		expect(EN).toEqual(DE);
	});

	test('frontmatter is complete and matches across languages', () => {
		for (const slug of DE) {
			const de = parseFrontmatter(read('de', slug)).data;
			const en = parseFrontmatter(read('en', slug)).data;
			expect(() => docMeta(slug, de, en)).not.toThrow();
			for (const field of ['section', 'order', 'icon', 'app', 'bot', 'avatar']) {
				expect(`${slug}.${field}=${en[field]}`).toBe(`${slug}.${field}=${de[field]}`);
			}
			expect(Number.isInteger(Number(de.order))).toBe(true);
		}
	});

	test('pages have a unique order inside their section', () => {
		const docs = DE.map((slug) =>
			docMeta(
				slug,
				parseFrontmatter(read('de', slug)).data,
				parseFrontmatter(read('en', slug)).data
			)
		);
		for (const section of DOC_SECTIONS) {
			const orders = docs.filter((doc) => doc.section === section).map((doc) => doc.order);
			expect(new Set(orders).size).toBe(orders.length);
		}
		expect(sortDocs(docs)[0].section).toBe('start');
		expect(groupDocs(docs).map((group) => group.id)).toEqual([...DOC_SECTIONS]);
	});

	test('bodies start without a duplicate title heading', () => {
		for (const lang of ['de', 'en'] as const) {
			for (const slug of DE) {
				expect(
					`${lang}/${slug}: ${parseFrontmatter(read(lang, slug)).body.trimStart()[0]}`
				).not.toBe(`${lang}/${slug}: #`);
			}
		}
	});

	test('links between pages and to images point at existing files', () => {
		for (const lang of ['de', 'en'] as const) {
			for (const slug of DE) {
				const body = parseFrontmatter(read(lang, slug)).body;
				for (const [, href] of body.matchAll(/\]\(([^)\s]+)/g)) {
					if (href.endsWith('.md') || href.includes('.md#')) {
						expect(`${lang}/${slug} -> ${href}: ${DE.includes(href.split(/\.md/)[0])}`).toBe(
							`${lang}/${slug} -> ${href}: true`
						);
					}
					if (href.startsWith('assets/')) {
						const file = `${ROOT}frontend/static/docs/${href.slice('assets/'.length)}`;
						expect(`${href}: ${Bun.file(file).size > 0}`).toBe(`${href}: true`);
					}
				}
			}
		}
	});

	test('old slugs redirect to pages that exist', () => {
		for (const [old, target] of Object.entries(DOC_REDIRECTS)) {
			expect(DE).not.toContain(old);
			if (target) expect(DE).toContain(target);
		}
	});

	test('frontmatter parser handles quotes and missing blocks', () => {
		const parsed = parseFrontmatter('---\ntitle: "A: B"\norder: 2\n---\nBody');
		expect(parsed.data).toEqual({ title: 'A: B', order: '2' });
		expect(parsed.body).toBe('Body');
		expect(parseFrontmatter('No frontmatter').data).toEqual({});
	});
});
