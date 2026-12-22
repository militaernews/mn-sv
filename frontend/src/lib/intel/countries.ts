/** Finding a country by what somebody types. */

/** Case, accents and compatibility forms ignored, so "turkiye" finds "Türkiye". */
const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');

/** Codes of the countries whose name or code contains every word of the query. Names that
 *  start with it come first. */
export function findCountries(
	codes: readonly string[],
	query: string,
	name: (code: string) => string
): string[] {
	const words = plain(query).split(/\s+/).filter(Boolean);
	const start = words.join(' ');
	return codes
		.map((code) => ({ code, name: plain(name(code)) }))
		.filter((item) =>
			words.every((word) => `${item.name} ${item.code.toLowerCase()}`.includes(word))
		)
		.sort(
			(a, b) =>
				Number(b.name.startsWith(start)) - Number(a.name.startsWith(start)) ||
				a.name.localeCompare(b.name)
		)
		.map(({ code }) => code);
}
