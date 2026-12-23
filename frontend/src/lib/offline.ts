/** What stays on the device so that the site can be read without a connection.
 *
 * Pure rules, shared by the service worker, the settings and the tests. Only public pages are
 * on the list; whatever needs a session or a pass is never kept. */

/** Built once for everybody: nothing about a person is in them. */
const BUILT =
	/^\/(?:$|about\/licenses$|brand$|changelog$|docs(?:\/|$)|legal(?:\/|$)|research(?:\/|$)|settings$|socmed\/converters$|tools$)/;
/** Public too, but rendered for whoever asks: the header says who is signed in. */
const RENDERED = /^\/(?:about|intel(?:\/[^/]+)?|newsmix\/stats|pricing)$/;
/** Rendered pages whose data can be used again on its own. Newsmix is not one of them: it has a
 *  layout whose part is left out of the answer when the app already has it. */
const REUSABLE = /^\/intel(?:\/[^/]+)?$/;

const DATA = '/__data.json';

/** How a page may be kept. A `rendered` copy goes when somebody signs in or out. */
export type Keeping = 'built' | 'rendered' | null;

export const keeping = (path: string): Keeping =>
	BUILT.test(path) ? 'built' : RENDERED.test(path) ? 'rendered' : null;

/** What the app fetches to change pages without loading a new one. */
export const isPageData = (path: string): boolean => path.endsWith(DATA);

/** The page a request is about, for its data as well as for the page itself. */
export const pageOf = (path: string): string =>
	isPageData(path) ? path.slice(0, -DATA.length) || '/' : path;

/** What a copy is filed under, or `null` when the request must not be kept.
 *  Only a server that renders the page reads the query; a built page is the same with any. */
export function keyOf({ pathname, searchParams }: URL): string | null {
	const page = pageOf(pathname);
	const kind = keeping(page);
	if (!kind || (kind === 'rendered' && isPageData(pathname) && !REUSABLE.test(page))) return null;
	const query = new URLSearchParams(
		[...searchParams].filter(([name]) => !name.startsWith('x-sveltekit-'))
	).toString();
	return kind === 'rendered' && query ? `${pathname}?${query}` : pathname;
}

/** The pages behind the addresses in the store: each once, without the data files. */
export function keptPages(addresses: Iterable<string>): string[] {
	const paths = [...addresses].map((address) => new URL(address, 'https://site').pathname);
	return [...new Set(paths.filter((path) => !isPageData(path) && keeping(path)))];
}
