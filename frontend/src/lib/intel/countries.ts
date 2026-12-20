/** Pure helpers for the country monitor on the Intel dashboard. */

export interface CountryItem {
	/** ISO country code, also the route parameter. */
	code: string;
	/** Country name in the reader's language. */
	name: string;
	/** Channels filed under the country. */
	sources: number;
	/** Coverage score 0-100, or null while there is nothing filed. */
	score: number | null;
}

export type CountrySort = 'sources' | 'az' | 'activity';

/** Case, accents and compatibility forms ignored, so "turkiye" finds "Türkiye". */
const normalise = (text: string) => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');

/** Countries whose name or code contains every word of the query. */
export function filterCountries(items: CountryItem[], query: string): CountryItem[] {
	const words = normalise(query).split(/\s+/).filter(Boolean);
	if (!words.length) return items;
	return items.filter((item) => {
		const haystack = normalise(`${item.name} ${item.code}`);
		return words.every((word) => haystack.includes(word));
	});
}

/**
 * Sorts by collected sources (the default), by name, or by coverage score.
 * Ties keep a stable, predictable order: more sources first, then name.
 */
export function sortCountries(items: CountryItem[], sort: CountrySort): CountryItem[] {
	const byName = (a: CountryItem, b: CountryItem) => a.name.localeCompare(b.name);
	const bySources = (a: CountryItem, b: CountryItem) => b.sources - a.sources;
	if (sort === 'az') return items.toSorted(byName);
	if (sort === 'activity') {
		return items.toSorted(
			(a, b) => (b.score ?? -1) - (a.score ?? -1) || bySources(a, b) || byName(a, b)
		);
	}
	return items.toSorted((a, b) => bySources(a, b) || byName(a, b));
}
