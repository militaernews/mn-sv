import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readOutline } from '../../frontend/src/lib/server/content/pdfOutline.js';
import { FINDINGS, findingsOf } from '../../frontend/src/lib/research/findings.js';
import { PRINTED_COUNT } from '../../frontend/src/lib/research/corpus.js';
import { PAPER_FIGURES } from '../../frontend/src/lib/research/figures.js';
import {
	bestPage,
	citedSections,
	pdfAt,
	placesOf
} from '../../frontend/src/lib/research/places.js';
import { PAPERS } from '../../frontend/src/lib/research.js';

const pdf = (file: string) =>
	readFileSync(join(import.meta.dir, '../../frontend/static/research', file));
const outlines = new Map(PAPERS.map((paper) => [paper.slug, readOutline(pdf(paper.file))]));

describe('the table of contents of a PDF', () => {
	test('has every numbered section with a page inside the paper', () => {
		for (const paper of PAPERS) {
			const outline = outlines.get(paper.slug)!;
			expect(outline.pages).toBe(paper.pages);
			expect(outline.sections[0]).toEqual({
				number: '1',
				title: 'Introduction',
				page: outline.sections[0].page
			});
			const pages = outline.sections.map((section) => section.page);
			expect(pages.every((page) => page >= 1 && page <= paper.pages)).toBe(true);
			// Sections follow each other.
			expect(pages).toEqual(pages.toSorted((a, b) => a - b));
		}
	});

	test('knows the page of every figure the site draws', () => {
		for (const paper of PAPERS)
			for (const figure of PAPER_FIGURES[paper.slug])
				expect(outlines.get(paper.slug)!.figures[figure.n - 1]).toBeGreaterThan(0);
	});

	test('knows the page of the table with the printed size of the corpus', () => {
		const { paper, table, page } = PRINTED_COUNT;
		expect(outlines.get(paper)!.tables[table - 1]).toBe(page);
	});

	test('is empty for a file that has none', () => {
		const empty = { pages: 0, sections: [], figures: [], tables: [], listings: [] };
		expect(readOutline(new TextEncoder().encode('%PDF-1.5\nnothing here'))).toEqual(empty);
	});
});

describe('the place of a finding', () => {
	test('is found for every finding of every paper', () => {
		for (const paper of PAPERS) {
			const outline = outlines.get(paper.slug)!;
			const sections = citedSections(paper.slug, outline);
			const lost = findingsOf(paper.slug).filter(
				(finding) => !placesOf(finding.source, sections, outline).length
			);
			expect(lost.map((finding) => `${finding.title}: ${finding.source}`)).toEqual([]);
		}
	});

	test('is the section the companion names, whatever number it has today', () => {
		const plain = (text: string) =>
			text
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, ' ')
				.trim();
		let named = 0;
		for (const { paper, source } of FINDINGS) {
			const outline = outlines.get(paper.slug)!;
			const sections = citedSections(paper.slug, outline);
			// "§5 The corpus": number and title together.
			for (const [, number, title] of source.matchAll(/§(\d+(?:\.\d+)?) ([A-Z][^·§(]{5,})/g)) {
				const today = plain(sections.get(number)?.title ?? '');
				expect(today).toStartWith(plain(title).slice(0, 9).trim());
				named++;
			}
		}
		expect(named).toBeGreaterThan(80);
	});

	test('names section, figure and page', () => {
		const outline = outlines.get('framing')!;
		const sections = citedSections('framing', outline);
		const places = placesOf('§7 Style drift · Figure 3', sections, outline);
		expect(places.map((place) => place.title)).toEqual(['Style drift', undefined]);
		expect(places[1].label).toBe('Figure 3');
		expect(bestPage(places)).toBe(places[1].page);
		// The number of an earlier typesetting must not come through.
		expect(places[0].label).toBe(
			`§${outline.sections.find((section) => section.title === 'Style drift')!.number}`
		);
	});

	test('reads two tables and ignores remarks in brackets', () => {
		const retrieval = outlines.get('retrieval')!;
		const both = placesOf('§4 · Tables 1 and 2', citedSections('retrieval', retrieval), retrieval);
		expect(both.map((place) => place.label).slice(1)).toEqual(['Table 1', 'Table 2']);
		const fakenews = outlines.get('fakenews')!;
		const one = placesOf(
			'§3.5 · Corroboration and sourcing (counts from §2.3)',
			citedSections('fakenews', fakenews),
			fakenews
		);
		expect(one.map((place) => place.label)).toEqual(['§3.5']);
	});

	test('opens the PDF at the page', () => {
		expect(pdfAt('framing.pdf', 12)).toBe('/research/framing.pdf#page=12');
		expect(pdfAt('framing.pdf')).toBe('/research/framing.pdf');
	});
});
