/** Which findings of the papers have been read. Pure rules; `paperProgress.svelte.ts` keeps the
 *  result in local storage. */

/** Numbers of the findings per paper, in the order they were read. */
export type PaperReading = Readonly<Record<string, readonly number[]>>;

/** What local storage holds, without anything a broken or older entry may contain. */
export function parseReading(raw: string | null): PaperReading {
	const result: Record<string, number[]> = {};
	try {
		const value: unknown = JSON.parse(raw ?? '{}');
		if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
		for (const [slug, read] of Object.entries(value)) {
			if (!Array.isArray(read)) continue;
			const numbers = read.filter((n): n is number => Number.isInteger(n) && n > 0);
			if (numbers.length) result[slug] = [...new Set(numbers)];
		}
	} catch {
		// Not JSON: start over.
	}
	return result;
}

/** The finding to go on with: the next unread one after the last that was read, then from the
 *  top. Undefined when all are read. */
export function nextUnreadFinding(read: readonly number[], total: number): number | undefined {
	const last = read.at(-1) ?? 0;
	for (let step = 0; step < total; step++) {
		const n = ((last + step) % total) + 1;
		if (!read.includes(n)) return n;
	}
	return undefined;
}
