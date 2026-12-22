/** "Did you mean …" for addresses that do not exist. Pure. */

/** Edit distance between two short strings. */
export function distance(a: string, b: string): number {
	let row = Array.from({ length: b.length + 1 }, (_, i) => i);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		}
		row = next;
	}
	return row[b.length];
}

const words = (path: string) =>
	decodeURIComponentSafe(path)
		.toLowerCase()
		.split(/[^\p{L}\p{N}]+/u)
		.filter((word) => word.length > 1);

function decodeURIComponentSafe(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

export interface Suggestable {
	href: string;
	/** Words that also describe the page, such as its title. */
	keywords?: string;
}

/** How alike two words are, 0 to 1. A shared beginning counts as close, unless one of
 *  them is only a small part of the other ("news" is not a typo of "newsmix"). */
function likeness(word: string, candidate: string): number {
	const [short, long] = word.length < candidate.length ? [word, candidate] : [candidate, word];
	const near = 1 - distance(word, candidate) / long.length;
	const typedHalf = candidate.startsWith(word) && word.length >= 3;
	const typedMore = word.startsWith(candidate) && short.length / long.length >= 0.6;
	return typedHalf || typedMore ? Math.max(near, 0.8) : near;
}

/**
 * The pages whose address or title is closest to the one that was asked for, best first.
 * A page only counts when at least one word is close, so an address with nothing in
 * common gets no suggestions instead of random ones. Among those, the page that fits
 * the most words of the address wins: "/newsmxi/netwrok" is the network, not the list.
 */
export function closestPages<T extends Suggestable>(
	path: string,
	pages: readonly T[],
	limit = 4
): T[] {
	const wanted = words(path);
	if (!wanted.length) return [];
	const score = (page: T) => {
		const own = words(page.href);
		const others = words(page.keywords ?? '');
		// Words from the address count a little more than words from the title.
		const fits = wanted.map((word) =>
			Math.max(
				0,
				...own.map((candidate) => likeness(word, candidate)),
				...others.map((candidate) => likeness(word, candidate) * 0.9)
			)
		);
		const best = Math.max(...fits);
		const mean = fits.reduce((sum, fit) => sum + fit, 0) / fits.length;
		// Shallow pages first when two are equally close.
		return { best, total: mean - own.length * 0.01 };
	};
	return pages
		.map((page, index) => ({ page, index, ...score(page) }))
		.filter((row) => row.best >= 0.6)
		.toSorted((a, b) => b.total - a.total || a.index - b.index)
		.slice(0, limit)
		.map((row) => row.page);
}
