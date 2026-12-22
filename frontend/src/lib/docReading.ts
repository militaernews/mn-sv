/** How far the guides have been read. Pure rules; `docProgress.svelte.ts` keeps the result
 *  in local storage. */

export interface Reading {
	/** The furthest point reached, in percent. */
	far: number;
	/** Id of the heading the reader was at last. */
	at?: string;
	done?: boolean;
}

export type Progress = Record<string, Reading>;

/** From here on the end is reached: the last lines are rarely scrolled all the way up. */
export const READ_AT = 95;
/** Below this a guide was only opened, not begun. */
const BEGUN_AT = 5;

export const isBegun = (reading: Reading | undefined) =>
	Boolean(reading && !reading.done && reading.far >= BEGUN_AT);

/** The reading after the reader moved to `percent`; the furthest point never goes back. */
export function advance(reading: Reading | undefined, percent: number, at?: string): Reading {
	const far = Math.max(reading?.far ?? 0, Math.min(100, Math.max(0, Math.round(percent))));
	return { ...reading, far, ...(at ? { at } : {}) };
}

/** What local storage holds, without anything a broken or older entry may contain. */
export function parseProgress(raw: string | null): Progress {
	const result: Progress = {};
	try {
		const value: unknown = JSON.parse(raw ?? '{}');
		if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
		for (const [slug, item] of Object.entries(value)) {
			if (typeof item?.far !== 'number' || !Number.isFinite(item.far)) continue;
			result[slug] = {
				...advance(undefined, item.far, typeof item.at === 'string' ? item.at : undefined),
				...(item.done === true ? { done: true } : {})
			};
		}
	} catch {
		// Not JSON: start over.
	}
	return result;
}

/** The guide to go on with: of the ones opened last, the first that is begun but not read. */
export function unfinished(recent: readonly string[], progress: Progress): string | undefined {
	return recent.find((slug) => isBegun(progress[slug]));
}

/** The next guide that is not read yet, after `slug` in reading order and then from the top. */
export function nextUnread<T extends { slug: string }>(
	ordered: readonly T[],
	progress: Progress,
	slug?: string
): T | undefined {
	const start = ordered.findIndex((doc) => doc.slug === slug) + 1;
	return [...ordered.slice(start), ...ordered.slice(0, start)].find(
		(doc) => doc.slug !== slug && !progress[doc.slug]?.done
	);
}
