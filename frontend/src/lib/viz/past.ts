/** Past searches, as they are kept in the browser: with words, or with a small copy of the
 *  picture, so that each can be repeated. Pure rules; `past.svelte.ts` keeps the list. */

export interface PastSearch {
	/** The same for all searches with one picture, or with the same words. */
	id: string;
	/** Milliseconds. */
	at: number;
	/** The words, or the name of the file. */
	text: string;
	/** A small data URL; only for pictures. */
	picture?: string;
	/** The collection searched; empty for all of them. */
	within: string;
	found: number;
	/** When the picture itself was posted first, in milliseconds. Missing without a copy. */
	first?: number;
}

export const MOST_PAST = 24;

const record = (value: unknown): Record<string, unknown> =>
	value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

function clean(value: unknown): PastSearch | null {
	const { id, at, text, picture, within, found, first } = record(value);
	if (typeof id !== 'string' || typeof at !== 'number' || typeof text !== 'string') return null;
	return {
		id,
		at,
		text,
		within: typeof within === 'string' ? within : '',
		found: typeof found === 'number' ? found : 0,
		...(typeof picture === 'string' && picture.startsWith('data:image/') && { picture }),
		...(typeof first === 'number' && { first })
	};
}

export const cleanPast = (value: unknown): PastSearch[] =>
	(Array.isArray(value) ? value : [])
		.map(clean)
		.filter((entry) => entry !== null)
		.slice(0, MOST_PAST);

export const wordsId = (words: string) => `words:${words.toLowerCase()}`;

const alike = (one: PastSearch, other: PastSearch) =>
	one.id === other.id || (one.picture !== undefined && one.picture === other.picture);

/** Puts a search first. An earlier one with the same picture or words makes room for it. */
export const remember = (list: readonly PastSearch[], entry: PastSearch): PastSearch[] =>
	[entry, ...list.filter((other) => !alike(entry, other))].slice(0, MOST_PAST);

/** What the page kept before it could repeat a search. Of a picture it only knew the name, so
 *  only the searches for words are worth taking over. */
export function fromOld(value: unknown): PastSearch[] {
	const list = (Array.isArray(value) ? value : []).flatMap((entry): PastSearch[] => {
		const { timestamp, results, searchParams } = record(entry);
		const { tags, imageFileName, collection } = record(searchParams);
		const words = Array.isArray(tags) ? tags.join(' ').trim() : '';
		if (!words || imageFileName || typeof timestamp !== 'number') return [];
		return [
			{
				id: wordsId(words),
				at: timestamp,
				text: words,
				within: typeof collection === 'string' ? collection : '',
				found: typeof results === 'number' ? results : 0
			}
		];
	});
	return list.toReversed().reduce<PastSearch[]>(remember, []);
}
