/** Measurements taken while a page is open. They live in memory only: nothing is stored,
 *  and closing the page forgets them. */

export interface Sample {
	at: number;
	/** Null: it did not answer. */
	value: number | null;
}

/** An hour of checks every 30 seconds. */
const KEEP = 120;

/** Adds one measurement per name; a second one for the same moment is ignored. */
export function remember(
	history: Record<string, Sample[]>,
	at: number,
	values: Record<string, number | null>
): Record<string, Sample[]> {
	const next = { ...history };
	for (const [name, value] of Object.entries(values)) {
		const samples = next[name] ?? [];
		if (samples.at(-1)?.at === at) continue;
		next[name] = [...samples, { at, value }].slice(-KEEP);
	}
	return next;
}

/** The middle value of the answers, which one slow answer does not move. */
export function median(samples: Sample[]): number | null {
	const values = samples.flatMap(({ value }) => (value === null ? [] : [value]));
	if (!values.length) return null;
	values.sort((a, b) => a - b);
	const middle = Math.floor(values.length / 2);
	return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

export interface Change {
	at: number;
	name: string;
	ok: boolean;
}

/** Services that went down or came back between two checks. */
export function stateChanges(
	before: { name: string; ok: boolean }[],
	after: { name: string; ok: boolean }[],
	at: number
): Change[] {
	const known = new Map(before.map(({ name, ok }) => [name, ok]));
	return after
		.filter(({ name, ok }) => known.has(name) && known.get(name) !== ok)
		.map(({ name, ok }) => ({ at, name, ok }));
}
