import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { citeFinding, citePaper } from '../../frontend/src/lib/research/cite.js';
import { composition, isCount, PRINTED_COUNT } from '../../frontend/src/lib/research/corpus.js';
import { compareEstimate, ESTIMATES } from '../../frontend/src/lib/research/estimates.js';
import {
	figureTable,
	PAPER_FIGURES,
	scaleOf,
	shareOf,
	ticksOf,
	written
} from '../../frontend/src/lib/research/figures.js';
import {
	excerpt,
	findingHref,
	FINDINGS,
	findingsOf,
	findingsOnFigure,
	marks,
	searchFindings
} from '../../frontend/src/lib/research/findings.js';
import { nextUnreadFinding, parseReading } from '../../frontend/src/lib/research/paperReading.js';
import { MEDIA_USES, TEXT_USES } from '../../frontend/src/lib/research/uses.js';
import { PAPER_CONTENT } from '../../frontend/src/lib/paperContent.js';
import { PAPERS, paperBySlug } from '../../frontend/src/lib/research.js';

const source = (path: string) =>
	readFileSync(join(import.meta.dir, '../../research', path), 'utf8');

describe('figures', () => {
	test('have a value for every label', () => {
		for (const figure of Object.values(PAPER_FIGURES).flat()) {
			for (const series of figure.series) expect(series.values).toHaveLength(figure.labels.length);
			if (figure.meaning) expect(figure.meaning).toHaveLength(figure.labels.length);
			const [from, to] = scaleOf(figure);
			const values = figure.series.flatMap((series) => series.values);
			expect(Math.min(...values)).toBeGreaterThanOrEqual(from);
			expect(Math.max(...values)).toBeLessThanOrEqual(to);
		}
	});

	// The numbers on the page have to stay the printed ones when a paper is typeset again.
	test('carry the numbers the papers are typeset from', () => {
		const specs = new Map<string, { labels: string[]; series: { values: number[] }[] }>(
			JSON.parse(source('charts/specs.json'))
		);
		const drawnFrom: [string, number, string][] = [
			['framing', 5, 'framing-lag'],
			['fakenews', 5, 'reliability-distribution'],
			['fakenews', 6, 'reliability-official'],
			['audience', 1, 'zombie-viewratio'],
			['audience', 2, 'zombie-buckets'],
			['audience', 3, 'zombie-participation'],
			['audience', 4, 'collector-coverage'],
			['audience', 7, 'newsmix-media'],
			['retrieval', 1, 'retrieval-recall10'],
			['retrieval', 2, 'retrieval-mrr'],
			['retrieval', 6, 'mnchat-bank'],
			['retrieval', 7, 'mnchat-overall'],
			['retrieval', 8, 'mnchat-topics'],
			['retrieval', 9, 'mnchat-fidelity']
		];
		for (const [slug, n, name] of drawnFrom) {
			const figure = PAPER_FIGURES[slug].find((entry) => entry.n === n)!;
			const spec = specs.get(name)!;
			expect(figure.labels).toEqual(spec.labels);
			expect(figure.series.map((series) => series.values)).toEqual(
				spec.series.map((series) => series.values)
			);
		}

		// The other figures of the framing paper are drawn in its LaTeX source.
		const tex = source('framing.tex');
		const [volume, prevalence, drift, length] = PAPER_FIGURES.framing;
		for (const [i, year] of volume.labels.entries())
			expect(tex).toContain(`(${year},${volume.series[0].values[i]})`);
		for (const [i, marker] of prevalence.labels.entries())
			expect(tex).toContain(`(${prevalence.series[0].values[i].toFixed(1)},${marker})`);
		for (const series of drift.series)
			expect(tex).toContain(
				series.values.map((value, i) => `(${drift.labels[i]},${value.toFixed(1)})`).join(' ')
			);
		for (const [i, bucket] of length.labels.entries())
			expect(tex).toContain(`({${bucket}},${length.series[0].values[i]})`);
	});

	test('can be copied as a table', () => {
		const table = figureTable(PAPER_FIGURES.retrieval[0]).split('\n');
		expect(table[0]).toBe('\tBM25 (%)\tTF-IDF cosine (%)');
		expect(table[1]).toBe('full\t100\t100');
		expect(table).toHaveLength(6);
	});

	test('place a value on their scale', () => {
		const [recall] = PAPER_FIGURES.retrieval;
		expect(shareOf(recall, 96)).toBe(0);
		expect(shareOf(recall, 98)).toBe(0.5);
		expect(shareOf(PAPER_FIGURES.audience[0], 33.32)).toBe(1);
		expect(ticksOf(recall)).toEqual([96, 97, 98, 99, 100]);
	});

	test('write a value in the number format of the reader', () => {
		const [recall, rank] = PAPER_FIGURES.retrieval;
		expect(written(recall, 98.7, 'en')).toBe('98.7%');
		expect(written(recall, 98.7, 'de').replace(/\s/, ' ')).toBe('98,7 %');
		expect(written(rank, 0.917, 'en')).toBe('0.917');
		expect(written({}, 1234, 'de')).toBe('1.234');
	});
});

describe('findings', () => {
	test('are counted through each paper and keep their text', () => {
		const total = Object.values(PAPER_CONTENT)
			.flatMap((content) => content.parts)
			.reduce((sum, part) => sum + part.insights.length, 0);
		expect(FINDINGS).toHaveLength(total);
		const audience = findingsOf('audience');
		expect(audience.map((finding) => finding.n)).toEqual(audience.map((_, i) => i + 1));
		expect(audience[0].text).toBe(PAPER_CONTENT.audience.parts[0].insights[0].text);
		expect(findingHref(audience[11])).toBe('/research/audience#finding-12');
	});

	test('are found by words, best first, across all papers', () => {
		const hits = searchFindings('subscribers reach');
		expect(hits.length).toBeGreaterThan(3);
		expect(new Set(hits.map((finding) => finding.paper.slug)).size).toBeGreaterThan(1);
		expect(hits.slice(0, 3).map((finding) => finding.title)).toContain(
			'Size buys reach, not attention'
		);
		expect(searchFindings('')).toEqual([]);
		expect(searchFindings('zzzz qqqq')).toEqual([]);
		const inside = searchFindings('emoji', findingsOf('framing'));
		expect(inside.every((finding) => finding.paper.slug === 'framing')).toBe(true);
	});

	test('match the beginnings of words, not letters inside them', () => {
		const hits = searchFindings('RAG');
		expect(hits.length).toBeGreaterThan(0);
		for (const { title, text } of hits) expect(`${title} ${text}`).toMatch(/\brag/i);
		const [first] = marks('An average RAG run', 'rag').filter((part) => part.hit);
		expect(first.text).toBe('RAG');
	});

	test('show the words around the match', () => {
		const [hit] = searchFindings('gini coefficient');
		expect(excerpt(hit, 'gini coefficient').toLowerCase()).toContain('gini');
	});

	test('know which of them discuss a figure', () => {
		const drift = findingsOnFigure(findingsOf('framing'), 3);
		expect(drift.map((finding) => finding.title)).toEqual(['A monotone change of register']);
	});
});

describe('citations', () => {
	const paper = paperBySlug('framing')!;
	const url = 'https://example.org/research/framing';

	test('exist as text, BibTeX and RIS', () => {
		expect(citePaper(paper, 'text', url, '2026-12-22')).toBe(
			`MilitärNews Research. (2026, December). ${paper.title} [Research paper]. MilitärNews. Retrieved 22 December 2026, from ${url}`
		);
		const bibtex = citePaper(paper, 'bibtex', url, '2026-12-22');
		expect(bibtex).toStartWith('@techreport{militaernews2026framing,');
		expect(bibtex).toContain('month       = dec,');
		expect(bibtex).toContain('author      = {{MilitärNews Research}},');
		expect(bibtex).toEndWith('\n}');
		const ris = citePaper(paper, 'ris', url, '2026-12-22').split('\n');
		expect(ris[0]).toBe('TY  - RPRT');
		expect(ris).toContain('DA  - 2026/12');
		expect(ris.at(-1)).toBe('ER  - ');
	});

	test('give a finding with its place', () => {
		const [finding] = findingsOf('framing');
		const text = citeFinding(finding, [{ label: '§1', title: 'Introduction', page: 1 }], url);
		expect(text).toStartWith(`${finding.title}. ${finding.text}`);
		expect(text).toEndWith(`MilitärNews Research (2026): ${paper.title}, §1 (p. 1). ${url}`);
	});
});

describe('estimates', () => {
	test('stand word for word in the finding they point to', () => {
		for (const { paper, finding, written } of ESTIMATES) {
			const text = findingsOf(paper).find((entry) => entry.title === finding)?.text;
			expect(text).toContain(written);
		}
		expect(PAPERS.every((paper) => ESTIMATES.some((entry) => entry.paper === paper.slug))).toBe(
			true
		);
	});

	test('are compared by factor, unless they are close', () => {
		expect(compareEstimate(10, 9.6)).toEqual({ kind: 'close' });
		expect(compareEstimate(48, 9.6)).toEqual({ kind: 'high', times: 5 });
		expect(compareEstimate(31.4, 62.8)).toEqual({ kind: 'low', times: 2 });
		expect(compareEstimate(0, 9.6)).toEqual({ kind: 'low', times: Infinity });
	});
});

describe('the size of the corpus', () => {
	test('is the printed one until a real count arrives', () => {
		// The numbers in the paper, without printing the whole source when one is gone.
		const printed = new Set(
			source('audience-site.tex')
				.replace(/\{,\}/g, ',')
				.match(/[\d,]+/g)
		);
		const { texts, readings, channels, active, citations } = PRINTED_COUNT;
		const known = [texts, readings, channels, active, citations].map((value) =>
			value.toLocaleString('en')
		);
		expect(known.filter((value) => !printed.has(value))).toEqual([]);

		const count = { channels: 3, texts: 9, readings: 9, at: 1 };
		expect(isCount(count)).toBe(true);
		// A data API without tables answers with zeros.
		expect(isCount({ ...count, channels: 0 })).toBe(false);
		expect(isCount({ error: 'busy' })).toBe(false);
		expect(isCount(null)).toBe(false);
	});

	test('lists languages by size and adds up what has none', () => {
		const rows = composition([
			{ code: 'uk', sources: 40 },
			{ code: 'root', sources: 3 },
			{ code: 'ru', sources: 80 },
			{ code: '', sources: 2 }
		]);
		expect(rows).toEqual([
			{ code: 'ru', sources: 80, share: 1 },
			{ code: 'uk', sources: 40, share: 0.5 },
			{ code: '', sources: 5, share: 0.0625 }
		]);
		expect(composition([])).toEqual([]);
	});
});

describe('what the record can answer', () => {
	test('is backed by a finding each', () => {
		for (const { paper, finding } of [...TEXT_USES, ...MEDIA_USES])
			expect(findingsOf(paper).map((entry) => entry.title)).toContain(finding);
	});
});

describe('reading progress', () => {
	test('survives broken and older entries', () => {
		expect(parseReading(null)).toEqual({});
		expect(parseReading('{broken')).toEqual({});
		expect(parseReading('[1]')).toEqual({});
		expect(
			parseReading('{"framing":[3,3,1,"2",0,-1,1.5],"audience":"all","retrieval":[]}')
		).toEqual({ framing: [3, 1] });
	});

	test('goes on after the finding read last and comes back to skipped ones', () => {
		expect(nextUnreadFinding([], 5)).toBe(1);
		expect(nextUnreadFinding([1, 2], 5)).toBe(3);
		expect(nextUnreadFinding([4, 5], 5)).toBe(1);
		expect(nextUnreadFinding([1, 3, 4, 5, 2], 5)).toBeUndefined();
	});
});
