import { describe, expect, test } from 'bun:test';
import {
	buildIndex,
	drawFrom,
	filterIndex,
	nearestNames,
	queryFacets
} from '#lib/server/newsmix/channels.js';
import { DEFAULT_QUERY, type ChannelQuery } from '#lib/newsmix/query.js';
import type { NetworkGraph, SourceRow } from '#lib/server/newsmix/newsmixApi.js';

const row = (channelId: number, channelName: string, extra: Partial<SourceRow> = {}) =>
	({
		channelId,
		channelName,
		displayName: null,
		username: null,
		bias: null,
		language: null,
		invite: null,
		avatarFileId: null,
		description: null,
		rating: 9,
		isActive: true,
		isSpread: false,
		destination: 1,
		destinationName: 'Hidden',
		apiId: 1,
		accountName: 'Hidden Account',
		...extra
	}) as SourceRow;

const rows = [
	row(1, 'Militär News', { username: 'militaernews', bias: '🇩🇪', language: 'German' }),
	row(2, 'Front Report', { username: 'frontreport', bias: '🇺🇦', language: 'English' }),
	row(3, 'Map Watch', { bias: '🇺🇦', language: 'English', description: 'Front maps daily' }),
	row(3, 'Duplicate'),
	row(4, 'Raw', { displayName: 'Shown Name' })
];

const graph: NetworkGraph = {
	channels: [],
	edges: [
		{ citing_id: 1, cited_id: 2, weight: 4 },
		{ citing_id: 3, cited_id: 2, weight: 1 },
		{ citing_id: 2, cited_id: 1, weight: 2 }
	],
	stats: [
		{ channel_id: 1, posts: 5 },
		{ channel_id: 3, posts: 50 }
	]
};

const index = buildIndex(rows, graph);
const names = (query: Partial<ChannelQuery>) =>
	filterIndex(index.entries, { ...DEFAULT_QUERY, ...query }).map((entry) => entry.summary.name);

describe('newsmix channel index', () => {
	test('builds summaries without internal fields', () => {
		expect(index.entries).toHaveLength(4);
		const front = index.byId.get(2)!.summary;
		expect(front).toEqual({
			channelId: 2,
			name: 'Front Report',
			username: 'frontreport',
			region: 'UA',
			regions: ['UA'],
			language: 'English',
			category: null,
			official: false,
			cited: 5,
			posts: 0,
			subscribers: null,
			perDay: null,
			quietSince: null
		});
		expect(JSON.stringify(index.entries.map((entry) => entry.summary))).not.toMatch(
			/Hidden|rating/
		);
		expect(index.byId.get(4)!.summary.name).toBe('Shown Name');
		expect(index.regions[0]).toEqual({ value: 'UA', count: 2 });
	});

	test('takes the latest logged subscriber count from the network signals', () => {
		const withSignals = buildIndex([row(9, 'Big Channel', { username: 'big' })], {
			channels: [],
			edges: [],
			stats: [],
			signals: [
				{
					channelId: 9,
					posts: 12,
					corroborated: 0,
					sourced: 3,
					windowDays: 14,
					computedAt: 1_797_000_000,
					subscribers: 12_345,
					postsPerDay: null,
					forwardShare: null,
					lastPostAt: null
				}
			]
		});
		expect(withSignals.byId.get(9)!.summary.subscribers).toBe(12_345);
	});

	test('counts and filters a channel under each of its countries', () => {
		const multi = buildIndex(
			[
				row(1, 'Sudan Watch', {
					bias: '🇸🇩🇷🇺',
					suggestedCategory: 'osint',
					suggestedOfficial: false
				}),
				row(2, 'Moscow Desk', { bias: 'ru', category: 'government', suggestedOfficial: true })
			],
			graph
		);
		expect(multi.regions).toEqual([
			{ value: 'RU', count: 2 },
			{ value: 'SD', count: 1 }
		]);
		const pick = (region: string) =>
			filterIndex(multi.entries, { ...DEFAULT_QUERY, region, sort: 'name' }).map(
				(entry) => entry.summary.name
			);
		expect(pick('🇷🇺')).toEqual(['Moscow Desk', 'Sudan Watch']);
		expect(pick('RU')).toEqual(['Moscow Desk', 'Sudan Watch']);
		expect(pick('🇸🇩')).toEqual(['Sudan Watch']);
		expect(multi.byId.get(1)!.summary).toMatchObject({ category: 'osint', official: false });
		expect(multi.byId.get(2)!.summary).toMatchObject({ category: 'government', official: true });
	});

	test('counts flags and ISO codes under one country', () => {
		const mixed = buildIndex(
			[
				row(1, 'Flag Filed', { bias: '🇺🇦🇵🇱' }),
				row(2, 'Code Filed', { bias: 'ua, PL' }),
				row(3, 'Legacy', { bias: 'pro-Kremlin' })
			],
			graph
		);
		expect(mixed.regions).toEqual([
			{ value: 'PL', count: 2 },
			{ value: 'UA', count: 2 },
			{ value: 'pro-Kremlin', count: 1 }
		]);
		expect(mixed.byId.get(2)!.summary).toMatchObject({
			region: 'UA PL',
			regions: ['UA', 'PL']
		});
		expect(
			filterIndex(mixed.entries, { ...DEFAULT_QUERY, region: 'PL', sort: 'name' }).map(
				(entry) => entry.summary.name
			)
		).toEqual(['Code Filed', 'Flag Filed']);
		expect(
			filterIndex(mixed.entries, { ...DEFAULT_QUERY, region: 'pro-Kremlin', sort: 'name' }).map(
				(entry) => entry.summary.name
			)
		).toEqual(['Legacy']);
	});

	test('sorts by citations, posts and name', () => {
		expect(names({})).toEqual(['Front Report', 'Militär News', 'Map Watch', 'Shown Name']);
		expect(names({ sort: 'posts' })[0]).toBe('Map Watch');
		expect(names({ sort: 'name' })).toEqual([
			'Front Report',
			'Map Watch',
			'Militär News',
			'Shown Name'
		]);
	});

	test('filters by region, language and every search term', () => {
		expect(names({ region: '🇺🇦' })).toEqual(['Front Report', 'Map Watch']);
		expect(names({ region: 'UA' })).toEqual(['Front Report', 'Map Watch']);
		expect(names({ lang: 'German' })).toEqual(['Militär News']);
		expect(names({ q: 'MILITAR' })).toEqual(['Militär News']);
		expect(names({ q: 'front daily' })).toEqual(['Map Watch']);
		expect(names({ q: 'nothing here' })).toEqual([]);
	});

	test('relevance ranks title matches above description matches', () => {
		expect(names({ q: 'front', sort: 'relevance' })).toEqual(['Front Report', 'Map Watch']);
	});

	test('sorts by audience and activity, unmeasured channels last', () => {
		const measured = buildIndex(rows, {
			...graph,
			signals: [signal(2, { subscribers: 900, postsPerDay: 4 }), signal(3, { postsPerDay: 12 })]
		});
		const order = (sort: ChannelQuery['sort']) =>
			filterIndex(measured.entries, { ...DEFAULT_QUERY, sort }).map((entry) => entry.summary.name);
		expect(order('subscribers')[0]).toBe('Front Report');
		expect(order('active').slice(0, 2)).toEqual(['Map Watch', 'Front Report']);
	});
});

const signal = (
	channelId: number,
	extra: Partial<NonNullable<NetworkGraph['signals']>[number]>
) => ({
	channelId,
	posts: 40,
	corroborated: 0,
	sourced: 0,
	windowDays: 14,
	computedAt: 1_797_000_000,
	subscribers: null,
	postsPerDay: null,
	forwardShare: null,
	lastPostAt: null,
	...extra
});

describe('quiet channels', () => {
	const at = 1_797_000_000;
	const quiet = (lastPostAt: number | null) =>
		buildIndex([row(1, 'One')], { ...graph, signals: [signal(1, { lastPostAt })] }).byId.get(1)!
			.summary.quietSince;

	test('two weeks without a post count, measured when the figures were taken', () => {
		expect(quiet(at - 20 * 86_400)).toBe(at - 20 * 86_400);
		expect(quiet(at - 13 * 86_400)).toBeNull();
		expect(quiet(null)).toBeNull();
	});
});

describe('what the list can be narrowed to', () => {
	const mixed = buildIndex(
		[
			row(1, 'Alpha', { bias: '🇺🇦', language: 'English', category: 'osint', official: false }),
			row(2, 'Beta', { bias: '🇺🇦', language: 'German', category: 'news', official: true }),
			row(3, 'Gamma', { bias: '🇷🇺', language: 'English', category: 'osint', official: true }),
			row(4, 'Delta', { bias: '🇺🇦', language: 'English', category: 'other', official: false })
		],
		{ channels: [], edges: [], stats: [] }
	);
	const facetsFor = (query: Partial<ChannelQuery>) =>
		queryFacets(mixed, { ...DEFAULT_QUERY, ...query });
	const counts = (list: { value: string; count: number }[]) =>
		Object.fromEntries(list.map((facet) => [facet.value, facet.count]));

	test('counts what each choice would leave under the other filters', () => {
		const facets = facetsFor({ region: '🇺🇦' });
		// Its own group is counted as if nothing were chosen there: these are the ways out.
		expect(counts(facets.regions)).toEqual({ UA: 3, RU: 1 });
		expect(counts(facets.kinds)).toEqual({ osint: 1, news: 1, other: 1 });
		expect(counts(facets.languages)).toEqual({ English: 2, German: 1 });
		expect(facets.official).toBe(1);
	});

	test('keeps the order of the whole index and lists what is empty now', () => {
		expect(facetsFor({}).regions.map((facet) => facet.value)).toEqual(['UA', 'RU']);
		const narrow = facetsFor({ q: 'gamma' });
		expect(narrow.regions).toEqual([
			{ value: 'UA', count: 0 },
			{ value: 'RU', count: 1 }
		]);
	});

	test('puts "other" last among the kinds', () => {
		expect(facetsFor({}).kinds.at(-1)?.value).toBe('other');
	});

	test('filters by kind and official mark', () => {
		const names = (query: Partial<ChannelQuery>) =>
			filterIndex(mixed.entries, { ...DEFAULT_QUERY, ...query }).map((entry) => entry.summary.name);
		expect(names({ kind: 'osint' })).toEqual(['Alpha', 'Gamma']);
		expect(names({ kind: 'osint', official: true })).toEqual(['Gamma']);
		expect(names({ kind: 'nonsense' })).toEqual([]);
	});
});

describe('a search without a match', () => {
	const near = (q: string) => nearestNames(index.entries, q).map((entry) => entry.summary.name);

	test('names the closest channels', () => {
		expect(near('Frnt Reprot')).toEqual(['Front Report']);
		expect(near('militernews')).toEqual(['Militär News']);
	});

	test('stays quiet when nothing is close', () => {
		expect(near('zzzzzz')).toEqual([]);
		expect(near('a')).toEqual([]);
	});
});

describe('a channel drawn at random', () => {
	const pool = buildIndex([row(1, 'One'), row(2, 'Two'), row(3, 'Silent')], {
		channels: [],
		edges: [],
		stats: [],
		signals: [signal(3, { lastPostAt: 1_797_000_000 - 60 * 86_400 })]
	}).entries;
	const draw = (seen: number[], random: number) =>
		drawFrom(pool, DEFAULT_QUERY, seen, random)?.entry.summary.name;

	test('leaves out what was just shown and prefers channels that still post', () => {
		expect(draw([], 0)).toBe('One');
		expect(draw([], 0.999)).toBe('Two');
		expect(draw([1], 0)).toBe('Two');
		expect(draw([1, 2], 0)).toBe('Silent');
	});

	test('starts over when everything was seen, and is empty when nothing fits', () => {
		expect(draw([1, 2, 3], 0)).toBe('One');
		expect(drawFrom(pool, { ...DEFAULT_QUERY, q: 'nothing' }, [], 0)).toBeNull();
		expect(drawFrom(pool, DEFAULT_QUERY, [], 1)?.from).toBe(3);
	});
});
