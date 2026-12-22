/** Search inside the guides. Pure, so it can be tested without a browser. */
import { highlightWords } from './highlight.js';
import { matchScore, rankWish } from './paletteSearch.js';
import type { Lang } from './projects.js';

/** One section of a guide, as plain text. */
export interface DocPart {
	/** Slug of the guide. */
	slug: string;
	/** Id of the heading; empty for what comes before the first one. */
	id: string;
	/** The heading, or the title of the guide. */
	title: string;
	text: string;
}

export interface DocHit {
	href: string;
	slug: string;
	title: string;
	/** The sentence around the first match. */
	snippet: string;
}

/** About `length` letters of the text around the place where most words of the query meet.
 *  `mark` decides what counts as a match. */
export function snippet(text: string, query: string, length = 150, mark = highlightWords): string {
	const hits: number[] = [];
	let at = 0;
	for (const part of mark(text, query)) {
		if (part.hit) hits.push(at);
		at += part.text.length;
	}
	const near = (start: number) =>
		hits.filter((hit) => hit >= start && hit < start + length - 40).length;
	const best = hits.reduce((a, b) => (near(b) > near(a) ? b : a), hits[0] ?? 0);

	let from = Math.max(0, best - 40);
	if (from > 0) from = text.indexOf(' ', from) + 1;
	let to = Math.min(text.length, from + length);
	if (to < text.length) to = Math.max(text.lastIndexOf(' ', to), from + 1);
	return `${from > 0 ? '…' : ''}${text.slice(from, to).trim()}${to < text.length ? '…' : ''}`;
}

/** The sections that fit the query, best first. Every word has to appear; when no section
 *  has them all, the query is read as a sentence and the telling words decide. `base` is
 *  where the texts live. */
export function searchParts(
	parts: readonly DocPart[],
	query: string,
	limit = 8,
	base = '/docs'
): DocHit[] {
	const exact = parts
		.map((part, index) => ({ part, index, score: matchScore(query, part) }))
		.filter((row) => row.score > 0)
		.toSorted((a, b) => b.score - a.score || a.index - b.index)
		.map((row) => row.part);
	return (exact.length ? exact : rankWish(parts, query)).slice(0, limit).map((part) => ({
		href: `${base}/${part.slug}${part.id ? `#${part.id}` : ''}`,
		slug: part.slug,
		title: part.title,
		snippet: snippet(part.text, query)
	}));
}

const loaded = new Map<Lang, Promise<DocPart[]>>();

/** The text of every guide in one language; fetched once, when somebody starts to search. */
export function loadParts(lang: Lang): Promise<DocPart[]> {
	let parts = loaded.get(lang);
	if (!parts) {
		parts = fetch(`/api/docs-text/${lang}`).then((response) => {
			if (!response.ok) throw new Error(`docs text: ${response.status}`);
			return response.json() as Promise<DocPart[]>;
		});
		// A failed load may be tried again with the next search.
		parts.catch(() => loaded.delete(lang));
		loaded.set(lang, parts);
	}
	return parts;
}
