/** Rules of the page about the picture search: whether everything that is stored can also be
 *  found. The archive counts its pictures, the search index counts its entries, one for each
 *  picture. */

export interface Stored {
	name: string;
	count: number;
}

export interface Indexed {
	name: string;
	points: number;
}

export type Coverage =
	/** The index names no entries: it is down, empty or could not be read. */
	| { state: 'silent' }
	/** Nothing to compare the index with. */
	| { state: 'unknown'; found: number }
	| { state: 'complete'; found: number }
	/** `missing` is the least it can be, because a picture may be in more than one collection. */
	| { state: 'gap'; found: number; missing: number };

/** Both numbers are read a moment apart and the index only estimates its own, so a difference
 *  below this share says nothing. */
const TOLERANCE = 0.01;

export function coverage(stored: readonly Stored[] | null, indexed: readonly Indexed[]): Coverage {
	// The index in use is the largest; older ones can stay behind.
	const found = Math.max(0, ...indexed.map(({ points }) => points));
	if (!found) return { state: 'silent' };
	const largest = Math.max(0, ...(stored ?? []).map(({ count }) => count));
	if (!largest) return { state: 'unknown', found };
	const missing = largest - found;
	return missing > largest * TOLERANCE
		? { state: 'gap', found, missing }
		: { state: 'complete', found };
}

/** Largest first; equal ones by name. */
export const bySize = <T extends { name: string }>(
	rows: readonly T[],
	size: (row: T) => number
): T[] => [...rows].sort((a, b) => size(b) - size(a) || a.name.localeCompare(b.name, 'en'));
