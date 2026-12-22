/** The findings of all papers as one list that can be searched. Pure, so it can be tested. */
import { snippet } from '../docsSearch.js';
import { highlightWords, type Segment } from '../highlight.js';
import { fold } from '../newsmix/query.js';
import { PAPER_CONTENT } from '../paperContent.js';
import { matchScore, rankWish } from '../paletteSearch.js';
import { PAPERS, type Paper } from '../research.js';

export interface Finding {
	paper: Paper;
	/** Counted through the whole paper, from 1. */
	n: number;
	/** The part of the paper, from 1, and its title. */
	part: number;
	partTitle: string;
	title: string;
	text: string;
	/** Where the companion found it; `placesOf()` turns it into today's section and page. */
	source: string;
}

export const findingId = (n: number) => `finding-${n}`;
export const findingHref = (finding: Pick<Finding, 'paper' | 'n'>) =>
	`/research/${finding.paper.slug}#${findingId(finding.n)}`;

export const FINDINGS: readonly Finding[] = PAPERS.flatMap((paper) => {
	let n = 0;
	return (PAPER_CONTENT[paper.slug]?.parts ?? []).flatMap((part, index) =>
		part.insights.map((insight) => ({
			...insight,
			paper,
			n: ++n,
			part: index + 1,
			partTitle: part.title
		}))
	);
});

export const findingsOf = (slug: string) =>
	FINDINGS.filter((finding) => finding.paper.slug === slug);

const wordsOf = (text: string) =>
	fold(text)
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);

/** Whether each word of the query begins a word of the finding: "RAG" is not in "average". */
function begins(finding: Finding, words: readonly string[]): boolean {
	const text = ` ${wordsOf(`${finding.title} ${finding.text}`).join(' ')}`;
	return words.every((word) => text.includes(` ${word}`));
}

/** The findings that fit, best first. Every word has to appear; when no finding has them all,
 *  the query is read as a sentence and the telling words decide. */
export function searchFindings(query: string, findings: readonly Finding[] = FINDINGS): Finding[] {
	const words = wordsOf(query);
	if (!words.length) return [];
	const exact = findings
		.filter((finding) => begins(finding, words))
		.map((finding, index) => ({ finding, index, score: matchScore(query, finding) }))
		.toSorted((a, b) => b.score - a.score || a.index - b.index)
		.map((row) => row.finding);
	return exact.length ? exact : rankWish(findings, query);
}

/** A text with the words that begin like a word of the query marked. */
export function marks(text: string, query: string): Segment[] {
	const parts = highlightWords(text, query);
	return parts.map((part, i) =>
		part.hit && /[\p{L}\p{N}]$/u.test(parts[i - 1]?.text ?? '') ? { ...part, hit: false } : part
	);
}

/** The words around the best match, for a list of results. */
export const excerpt = (finding: Finding, query: string) =>
	snippet(finding.text, query, 170, marks);

/** The findings that discuss a figure, e.g. 3 for "Figure 3". */
export const findingsOnFigure = (findings: readonly Finding[], figure: number) =>
	findings.filter((finding) => new RegExp(`Figure ${figure}\\b`).test(finding.source));
