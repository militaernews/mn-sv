/** What a browser may remember about earlier visits. Pure rules; the stores
 *  `trail.svelte.ts` and `whatsNew.svelte.ts` keep the result in local storage. */

export interface TrailEntry {
	href: string;
	title: string;
}

export const TRAIL_MAX = 8;

/** Pages worth coming back to: one channel, region, paper or guide, not the sections.
 *  Account, console and one-time links are not on the list and are never kept. */
const WORTH = [
	/^\/newsmix\/(channel\/(?!new$)[^/]+|network|stats|compare|language\/[^/]+)$/,
	/^\/intel\/[^/]+$/,
	/^\/docs\/[^/]+$/,
	/^\/research\/[^/]+$/,
	/^\/socmed\/[^/]+$/,
	/^\/(chart|geo|viz|brand|litfass|osint2)$/
];

export const worthRemembering = (path: string) => WORTH.some((pattern) => pattern.test(path));

/** The page title without the site's name at the end. */
export const plainTitle = (title: string) =>
	title.replace(/\s*[·|–-]\s*MilitärNews\s*$/i, '').trim();

/** Newest first, each address once. */
export function remember(entries: readonly TrailEntry[], entry: TrailEntry): TrailEntry[] {
	return [entry, ...entries.filter((item) => item.href !== entry.href)].slice(0, TRAIL_MAX);
}

/** True when `latest` is a later day than the one seen last. Dates are ISO days. */
export function isFresh(latest: string | undefined, seen: string | null): boolean {
	return Boolean(latest && seen && latest > seen);
}
