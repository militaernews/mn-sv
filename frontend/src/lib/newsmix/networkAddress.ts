/** What the network page shows, written into its address: a question, a channel, a community,
 * two connected channels, the filters and where the map looks. Channels go in by handle, so
 * a link stays readable and survives a new layout; a community is named by its lead. */
import { isCategory } from './analysis.js';
import { regionCodeList } from './regions.js';
import { languagesOf, NO_FILTERS, SUBSCRIBER_STEPS, type NetworkFilters } from './networkFilter.js';
import type { NetworkMap } from './networkMap.js';
import { isQuestion, type QuestionId } from './networkQuestions.js';

export type NetworkViewKind = 'map' | 'table';
export type SizeBy = 'subscribers' | 'influence';
export type ColorBy = 'community' | 'region' | 'reliability';

/** Where the map looks: the point in the middle and how much of the layout the shorter side
 * of the picture shows, which means the same on every screen. */
export interface Spot {
	x: number;
	y: number;
	span: number;
}

export interface NetworkPlace {
	view: NetworkViewKind;
	/** The open question; beside a channel the one that "back" leads to. */
	ask: QuestionId;
	channel: number | null;
	group: number | null;
	/** The two channels to connect. */
	from: number | null;
	to: number | null;
	filters: NetworkFilters;
	/** Links with fewer forwards and mentions are hidden. */
	least: number;
	size: SizeBy | null;
	color: ColorBy;
	/** Only set once somebody has moved the map. */
	at: Spot | null;
}

export const START: NetworkPlace = {
	view: 'map',
	ask: 'cited',
	channel: null,
	group: null,
	from: null,
	to: null,
	filters: NO_FILTERS,
	least: 1,
	size: null,
	color: 'community',
	at: null
};

/** The place an address stands for. Whatever it says that is not on the map is left out. */
export function readPlace(params: Pick<URLSearchParams, 'get'>, map: NetworkMap): NetworkPlace {
	const channel = (key: string): number | null => {
		const value = params.get(key)?.trim();
		if (!value) return null;
		const handle = value.replace(/^@/, '').toLowerCase();
		const node = value.startsWith('@')
			? map.nodes.find((entry) => entry.username?.toLowerCase() === handle)
			: map.nodes.find((entry) => entry.id === Number(value));
		return node?.id ?? null;
	};
	const list = (key: string, known: Set<string>) => [
		...new Set((params.get(key) ?? '').split(',').filter((value) => value && known.has(value)))
	];
	const region = (key: string) => {
		const known = new Set(map.nodes.flatMap((node) => regionCodeList(node.regions)));
		const picked = regionCodeList((params.get(key) ?? '').split(','));
		return picked.filter((value) => known.has(value));
	};
	const lead = channel('group');
	const community = map.nodes.find((node) => node.id === lead)?.community ?? -1;
	const ask = params.get('ask');
	const [from, to] = [channel('from'), channel('to')];
	const [x, y, span] = (params.get('at') ?? '').split(',').map(Number);
	const least = Number(params.get('min'));
	const reliability = Number(params.get('rel'));
	const subscribers = Number(params.get('subs'));
	const color = params.get('color');
	const size = params.get('size');
	return {
		view: params.get('view') === 'table' ? 'table' : 'map',
		ask: isQuestion(ask) ? ask : START.ask,
		channel: channel('channel'),
		group: community >= 0 ? community : null,
		from,
		to: to === from ? null : to,
		filters: {
			text: '',
			regions: region('region'),
			languages: list('lang', new Set(map.nodes.flatMap(languagesOf))),
			categories: list('kind', new Set(map.nodes.flatMap((node) => node.category ?? []))),
			official: params.get('official') === '1',
			inFeeds: params.get('feeds') === '1',
			minReliability: reliability >= 1 && reliability <= 5 ? Math.floor(reliability) : 0,
			minSubscribers: SUBSCRIBER_STEPS.includes(subscribers) ? subscribers : 0
		},
		least: Number.isInteger(least) && least > 1 ? least : 1,
		size: size === 'subscribers' || size === 'influence' ? size : null,
		color: color === 'region' || color === 'reliability' ? color : 'community',
		at: [x, y, span].every(Number.isFinite) && span > 0 ? { x, y, span } : null
	};
}

/** The address of a place, as `keepInUrl` takes it: each value with its standard. */
export function writePlace(place: NetworkPlace, map: NetworkMap): Record<string, [string, string]> {
	const handle = (id: number | null | undefined) => {
		if (id == null) return '';
		const username = map.nodes.find((node) => node.id === id)?.username;
		return username ? `@${username}` : String(id);
	};
	const { filters, at } = place;
	return {
		view: [place.view, START.view],
		ask: [place.ask, START.ask],
		channel: [handle(place.channel), ''],
		group: [place.group == null ? '' : handle(map.communities[place.group]?.lead), ''],
		from: [handle(place.from), ''],
		to: [handle(place.to), ''],
		region: [filters.regions.join(','), ''],
		lang: [filters.languages.join(','), ''],
		kind: [filters.categories.filter(isCategory).join(','), ''],
		official: [filters.official ? '1' : '', ''],
		feeds: [filters.inFeeds ? '1' : '', ''],
		rel: [String(filters.minReliability || ''), ''],
		subs: [String(filters.minSubscribers || ''), ''],
		min: [String(place.least), String(START.least)],
		size: [place.size ?? '', ''],
		color: [place.color, START.color],
		at: [at ? [at.x, at.y, at.span].map(Math.round).join(',') : '', '']
	};
}
