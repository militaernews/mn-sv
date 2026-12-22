/** Ranking for the quick search. Pure, so the order can be tested without a browser. */
import { fold } from './newsmix/query.js';

export interface Searchable {
	title: string;
	/** A sentence about the entry; matches here rank below the title. */
	text?: string;
	/** Extra words people may type: synonyms, other languages, old names. */
	keywords?: string;
}

/** The folded words of a query; an empty list means "no query". */
export function tokens(query: string): string[] {
	return fold(query).split(/\s+/).filter(Boolean);
}

/** True when `needle` starts a word inside `hay`. */
function startsWord(hay: string, needle: string): boolean {
	let at = hay.indexOf(needle);
	while (at !== -1) {
		if (at === 0 || !/[\p{L}\p{N}]/u.test(hay[at - 1])) return true;
		at = hay.indexOf(needle, at + 1);
	}
	return false;
}

/** True when the letters of `needle` appear in `hay` in order, for typos like "nwsmix". */
function isSubsequence(needle: string, hay: string): boolean {
	let i = 0;
	for (const char of hay) if (char === needle[i]) i++;
	return i === needle.length;
}

function tokenScore(token: string, title: string, keywords: string, text: string): number {
	if (title === token) return 120;
	if (title.startsWith(token)) return 100;
	if (startsWord(title, token)) return 80;
	if (title.includes(token)) return 55;
	if (startsWord(keywords, token)) return 50;
	if (keywords.includes(token)) return 32;
	if (startsWord(text, token)) return 22;
	if (text.includes(token)) return 12;
	if (token.length >= 4 && isSubsequence(token, title)) return 6;
	return 0;
}

/** How well an entry fits the query; 0 when a word of the query is missing everywhere. */
export function matchScore(query: string, entry: Searchable): number {
	const words = tokens(query);
	if (!words.length) return 0;
	const title = fold(entry.title);
	const keywords = fold(entry.keywords ?? '');
	const text = fold(entry.text ?? '');
	let sum = 0;
	for (const word of words) {
		const score = tokenScore(word, title, keywords, text);
		if (score === 0) return 0;
		sum += score;
	}
	// The whole query at the start of the title beats the same words scattered around.
	const phrase = words.join(' ');
	const bonus = words.length > 1 && title.startsWith(phrase) ? 40 : 0;
	return sum / words.length + bonus;
}

/** Matching entries, best first; entries with the same score keep their order. */
export function rank<T extends Searchable>(entries: readonly T[], query: string): T[] {
	return entries
		.map((entry, index) => ({ entry, index, score: matchScore(query, entry) }))
		.filter((row) => row.score > 0)
		.toSorted((a, b) => b.score - a.score || a.index - b.index)
		.map((row) => row.entry);
}

/** Words that say nothing about the wish itself. Folded, English, German and Ukrainian. */
const FILLER = new Set(
	(
		'the and for with from into that this what where when how can could want need would like ' +
		'some find make get see use ich will mochte wie was wo der die das den dem ein eine einen ' +
		'fur mit von aus und mein meine meinen kann finden machen я хочу як де що для мені мій моя'
	).split(' ')
);

/** One word of a sentence; also tries it without its ending ("photos", "Karten"). */
function wordScore(word: string, title: string, keywords: string, text: string): number {
	const full = tokenScore(word, title, keywords, text);
	const cut = (letters: number, weight: number) =>
		word.length - letters >= 4
			? tokenScore(word.slice(0, -letters), title, keywords, text) * weight
			: 0;
	return Math.max(full, cut(1, 0.85), cut(2, 0.75));
}

/** Like `rank`, for a wish in whole words ("check where a photo is from"): a word that fits
 *  nowhere lowers the score instead of ruling the entry out. */
export function rankWish<T extends Searchable>(entries: readonly T[], query: string): T[] {
	const all = tokens(query);
	const telling = all.filter((word) => word.length > 2 && !FILLER.has(word));
	const words = telling.length ? telling : all;
	if (!words.length) return [];
	return entries
		.map((entry, index) => {
			const title = fold(entry.title);
			const keywords = fold(entry.keywords ?? '');
			const text = fold(entry.text ?? '');
			const sum = words.reduce((total, word) => total + wordScore(word, title, keywords, text), 0);
			return { entry, index, score: sum / words.length };
		})
		.filter((row) => row.score >= 10)
		.toSorted((a, b) => b.score - a.score || a.index - b.index)
		.map((row) => row.entry);
}
