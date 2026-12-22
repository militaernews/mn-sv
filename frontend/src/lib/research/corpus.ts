/** The size of the corpus: what was counted last in print, and what is counted now. */

export interface CorpusCount {
	channels: number;
	active: number;
	texts: number;
	languages: number;
	readings: number;
	citations: number;
	/** Unix seconds of the oldest and newest stored post. */
	firstPost: number;
	lastPost: number;
	/** When it was counted, in milliseconds. */
	at: number;
}

/** The last count that is printed: Table 5 of the audience paper, taken on 21 December 2026.
 *  The page shows it until the current one arrives, and keeps it when that fails. */
export const PRINTED_COUNT = {
	paper: 'audience',
	table: 5,
	page: 24,
	at: Date.UTC(2026, 11, 21),
	channels: 892,
	active: 111,
	texts: 13_919_831,
	readings: 15_881_045,
	citations: 211
} as const;

/** Whether an answer is a real count; a backend without tables answers with zeros. */
export function isCount(value: unknown): value is CorpusCount {
	const count = value as Partial<CorpusCount> | null;
	return (
		typeof count === 'object' &&
		count !== null &&
		[count.channels, count.texts, count.readings, count.at].every(
			(entry) => typeof entry === 'number' && Number.isFinite(entry) && entry > 0
		)
	);
}

export interface Share {
	/** Language or country code; empty for sources without one. */
	code: string;
	sources: number;
	/** Of the longest row, 0 to 1. */
	share: number;
}

/** Codes that only say that nothing is known. */
const UNKNOWN = new Set(['', 'und', 'root', 'zxx', 'mis', 'mul']);

/** Rows by size; what has no language or country is added up and comes last. */
export function composition(rows: readonly { code: string; sources: number }[]): Share[] {
	const known = rows
		.filter((row) => !UNKNOWN.has(row.code) && row.sources > 0)
		.toSorted((a, b) => b.sources - a.sources || a.code.localeCompare(b.code));
	const rest = rows
		.filter((row) => UNKNOWN.has(row.code))
		.reduce((sum, row) => sum + row.sources, 0);
	const all = rest > 0 ? [...known, { code: '', sources: rest }] : known;
	const longest = Math.max(1, ...all.map((row) => row.sources));
	return all.map((row) => ({ ...row, share: row.sources / longest }));
}
