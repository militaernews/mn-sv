/** What a search result means, and how a list of results is put in order.
 *
 * The service answers with one number per result. For a picture, a result found by its
 * fingerprint scores 1 minus the share of the 64 bits that differ; every other result is a
 * likeness. For words, 1 means they are in the caption or can be read in the picture. */
import { primaryLink, type SearchHit } from './SearchHit.js';

/** What was searched with. */
export type Mode = 'picture' | 'words';

/** How a result belongs to the search: the picture itself, the words themselves, or
 *  something that looks like it. */
export type Kind = 'same' | 'text' | 'alike';

/** The service rejects longer texts. */
export const MAX_WORDS = 200;
/** Bits in a fingerprint. */
export const BITS = 64;
/** The most bits that may differ, for a search that also accepts edited copies. */
export const LOOSE = 16;

/** How many bits of the fingerprint agree, or null when the score is only a likeness. */
export function agreeing(score: number): number | null {
	const bits = score * BITS;
	return Number.isInteger(bits) && bits >= BITS - LOOSE ? bits : null;
}

export function kindOf(score: number, mode: Mode): Kind {
	if (mode === 'words') return score >= 1 ? 'text' : 'alike';
	return agreeing(score) === null ? 'alike' : 'same';
}

/** When a result was first posted, as far as the archive knows; NaN without a post. */
export const postedAt = (hit: SearchHit): number => Date.parse(primaryLink(hit)?.posted_at ?? '');

/** The result that was posted first, or null when none has a date. */
export function oldest(hits: readonly SearchHit[]): SearchHit | null {
	const dated = hits.filter((hit) => !Number.isNaN(postedAt(hit)));
	if (!dated.length) return null;
	return dated.reduce((first, hit) => (postedAt(hit) < postedAt(first) ? hit : first));
}

export const ORDERS = ['match', 'oldest', 'newest'] as const;
export type Order = (typeof ORDERS)[number];

/** Results come best first. Those without a date go last when sorting by date. */
export function ordered(hits: readonly SearchHit[], order: Order): readonly SearchHit[] {
	if (order === 'match') return hits;
	const last = order === 'oldest' ? Infinity : -Infinity;
	const at = (hit: SearchHit) => (Number.isNaN(postedAt(hit)) ? last : postedAt(hit));
	return hits.toSorted((a, b) => {
		const [x, y] = [at(a), at(b)];
		if (x === y) return 0;
		return (order === 'oldest' ? x < y : x > y) ? -1 : 1;
	});
}

/** Why a search gave no answer. */
export type Trouble = 'busy' | 'file' | 'pass' | 'offline' | 'down';

export function troubleOf(status: number): Trouble {
	if (status === 429) return 'busy';
	if (status === 401 || status === 403) return 'pass';
	return [400, 413, 415, 422].includes(status) ? 'file' : 'down';
}
