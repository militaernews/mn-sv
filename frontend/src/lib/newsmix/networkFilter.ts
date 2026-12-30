/** Faceted filtering of the citation network's channels.
 *
 * Pure functions over the already-loaded view: the map filters its 160
 * channels on every keystroke without touching the server or re-running the
 * layout, which is what keeps it fast.
 */
import type { NetworkNode } from './types.js';
import { fold } from './query.js';
import { regionCodeList, regionCodes } from './regions.js';

export interface NetworkFilters {
	/** Free text over channel name and handle; every term must match. */
	text: string;
	/** ISO country codes; a channel matches when any of its countries is picked. */
	regions: string[];
	languages: string[];
	categories: string[];
	official: boolean;
	inFeeds: boolean;
	/** 0 = any, else the lowest reliability score (1-5) a channel may have. */
	minReliability: number;
	/** 0 = any, else the smallest subscriber count. */
	minSubscribers: number;
}

export const NO_FILTERS: NetworkFilters = {
	text: '',
	regions: [],
	languages: [],
	categories: [],
	official: false,
	inFeeds: false,
	minReliability: 0,
	minSubscribers: 0
};

/** Subscriber floors offered by the filter. */
export const SUBSCRIBER_STEPS = [0, 1_000, 10_000, 100_000, 1_000_000];

export interface Facet {
	value: string;
	count: number;
}

/** The languages of a channel; the stored value can list several ("German/English"). */
export function languagesOf(node: NetworkNode): string[] {
	return (node.language ?? '')
		.split(/[,/;]+/)
		.map((value) => value.trim())
		.filter(Boolean);
}

function rank(counts: Map<string, number>): Facet[] {
	return [...counts.entries()]
		.map(([value, count]) => ({ value, count }))
		.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** The pickable values of each facet, with how many channels carry them. */
export function facets(nodes: NetworkNode[]): {
	regions: Facet[];
	languages: Facet[];
	categories: Facet[];
} {
	const regions = new Map<string, number>();
	const languages = new Map<string, number>();
	const categories = new Map<string, number>();
	for (const node of nodes) {
		for (const region of regionCodeList(node.regions))
			regions.set(region, (regions.get(region) ?? 0) + 1);
		for (const language of languagesOf(node))
			languages.set(language, (languages.get(language) ?? 0) + 1);
		if (node.category) categories.set(node.category, (categories.get(node.category) ?? 0) + 1);
	}
	return { regions: rank(regions), languages: rank(languages), categories: rank(categories) };
}

/** Whether one channel passes every filter. */
export function matches(node: NetworkNode, filters: NetworkFilters): boolean {
	const terms = fold(filters.text).split(/\s+/).filter(Boolean);
	if (terms.length) {
		const text = fold(`${node.name} ${node.username ?? ''}`);
		if (!terms.every((term) => text.includes(term))) return false;
	}
	if (filters.regions.length) {
		const wanted = regionCodeList(filters.regions);
		const countries = regionCodeList(node.regions);
		if (!wanted.some((region) => countries.includes(region))) return false;
	}
	if (
		filters.languages.length &&
		!languagesOf(node).some((language) => filters.languages.includes(language))
	)
		return false;
	if (filters.categories.length && !filters.categories.includes(node.category ?? '')) return false;
	if (filters.official && !node.official) return false;
	if (filters.inFeeds && !node.inFeeds) return false;
	if (filters.minReliability && (node.reliability ?? 0) < filters.minReliability) return false;
	if (filters.minSubscribers && (node.subscribers ?? 0) < filters.minSubscribers) return false;
	return true;
}

/** The channels passing the filters, in their original order. */
export function filterNodes(nodes: NetworkNode[], filters: NetworkFilters): NetworkNode[] {
	return nodes.filter((node) => matches(node, filters));
}

/** How many filter groups are set, for the badge on the filter button. */
export function activeFilters(filters: NetworkFilters): number {
	return (
		(filters.text.trim() ? 1 : 0) +
		filters.regions.length +
		filters.languages.length +
		filters.categories.length +
		(filters.official ? 1 : 0) +
		(filters.inFeeds ? 1 : 0) +
		(filters.minReliability ? 1 : 0) +
		(filters.minSubscribers ? 1 : 0)
	);
}
