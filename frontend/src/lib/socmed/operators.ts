/** The search words behind the toolkit: which ones an address uses and which ones the quick
 *  search adds. Pure and testable; their explanations are in `wording.ts`. */

export const OPERATORS = [
	'exact',
	'or',
	'without',
	'from',
	'to',
	'since',
	'until',
	'geocode',
	'site',
	'inurl',
	'intitle',
	'allintext',
	'related',
	'link',
	'after',
	'before',
	'filetype',
	'ip',
	'feed'
] as const;
export type OperatorId = (typeof OPERATORS)[number];

/** How each one looks in a query. `without` only counts before a word, not inside one. */
const LOOKS: Record<OperatorId, RegExp> = {
	exact: /"/,
	or: /\sOR\s/,
	without: /(^|\s)-(?=[\w"])/,
	from: /\bfrom:/,
	to: /\bto:/,
	since: /\bsince:/,
	until: /\buntil:/,
	geocode: /\bgeocode:/,
	site: /\bsite:/,
	inurl: /\binurl:/,
	intitle: /\bintitle:/,
	allintext: /\ballintext:/,
	related: /\brelated:/,
	link: /\blink:/,
	after: /\bafter:/,
	before: /\bbefore:/,
	filetype: /\bfiletype:/,
	ip: /\bip:/,
	feed: /\bfeed:/
};

/** The parts of an address that hold a query: everything behind the first ? or #. */
export function queryText(url: string): string {
	const query = url.replace(/^[^?#]*[?#]?/, '');
	try {
		return decodeURIComponent(query.replace(/\+/g, ' '));
	} catch {
		return query.replace(/\+/g, ' ');
	}
}

/** The search words an address uses, in a fixed order. */
export function operatorsIn(url: string): OperatorId[] {
	// "q=" and "gsc.q=" stand directly before the first word.
	const text = queryText(url).replace(/(^|&)[\w.]+=/g, ' ');
	return OPERATORS.filter((id) => LOOKS[id].test(text));
}
