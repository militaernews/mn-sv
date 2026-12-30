/** The Newsmix channel index query: what the URL says, parsed and serialised the
 * same way on the server and in the browser so every view is shareable. */

import { canonicalBias } from './regions.js';
import { CHANNEL_SORTS } from './sortChannels.js';

export const SORTS = [...CHANNEL_SORTS, 'relevance'] as const;
export type Sort = (typeof SORTS)[number];

export interface ChannelQuery {
	/** Free-text search over name, handle and description. */
	q: string;
	/** Region as a canonical ISO code (legacy free text stays as stored). Empty means all. */
	region: string;
	/** Content language. Empty means all. */
	lang: string;
	/** Kind of channel, one of `CATEGORIES` in `analysis.ts`. Empty means all. */
	kind: string;
	/** Only official accounts of governments, armed forces and office holders. */
	official: boolean;
	sort: Sort;
}

export const PAGE_SIZE = 40;
const MAX_QUERY = 80;

export const DEFAULT_QUERY: ChannelQuery = {
	q: '',
	region: '',
	lang: '',
	kind: '',
	official: false,
	sort: 'cited'
};

const clip = (value: string | null) => (value ?? '').trim().slice(0, MAX_QUERY);

export function parseQuery(params: URLSearchParams): ChannelQuery {
	const sort = params.get('sort') as Sort | null;
	const q = clip(params.get('q') ?? params.get('name'));
	return {
		q,
		region: clip(canonicalBias(params.get('region') ?? params.get('bias'))),
		lang: clip(params.get('lang')),
		kind: clip(params.get('kind')),
		official: params.get('official') === '1',
		// A search defaults to relevance; browsing defaults to the most cited channels.
		sort: sort && SORTS.includes(sort) ? sort : q ? 'relevance' : 'cited'
	};
}

/** URL parameters for `query`, leaving out every default so links stay short. */
export function queryParams(query: ChannelQuery): URLSearchParams {
	const params = new URLSearchParams();
	if (query.q) params.set('q', query.q);
	if (query.region) params.set('region', query.region);
	if (query.lang) params.set('lang', query.lang);
	if (query.kind) params.set('kind', query.kind);
	if (query.official) params.set('official', '1');
	const defaultSort = query.q ? 'relevance' : 'cited';
	if (query.sort !== defaultSort) params.set('sort', query.sort);
	return params;
}

export function queryHref(base: string, query: ChannelQuery): string {
	const search = queryParams(query).toString();
	return search ? `${base}?${search}` : base;
}

/** How many filters narrow the list, the search aside. */
export function filterCount(query: ChannelQuery): number {
	return [query.region, query.lang, query.kind, query.official].filter(Boolean).length;
}

export function isFiltered(query: ChannelQuery): boolean {
	return Boolean(query.q) || filterCount(query) > 0;
}

/** Lower-case and strip accents, so "Militär" matches "militar" and "MILITÄR". */
export function fold(value: string): string {
	return value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();
}
