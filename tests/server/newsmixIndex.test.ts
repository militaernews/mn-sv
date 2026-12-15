import { describe, expect, test } from 'bun:test';
import { buildIndex, filterIndex } from '#lib/server/newsmix/channels.js';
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
const names = (query: Partial<Parameters<typeof filterIndex>[1]>) =>
	filterIndex(index.entries, { q: '', region: '', lang: '', sort: 'cited', ...query }).map(
		(entry) => entry.summary.name
	);

describe('newsmix channel index', () => {
	test('builds summaries without internal fields', () => {
		expect(index.entries).toHaveLength(4);
		const front = index.byId.get(2)!.summary;
		expect(front).toEqual({
			channelId: 2,
			name: 'Front Report',
			username: 'frontreport',
			region: '🇺🇦',
			regions: ['🇺🇦'],
			language: 'English',
			category: null,
			official: false,
			cited: 5,
			posts: 0,
			subscribers: null
		});
		expect(JSON.stringify(index.entries.map((entry) => entry.summary))).not.toMatch(
			/Hidden|rating/
		);
		expect(index.byId.get(4)!.summary.name).toBe('Shown Name');
		expect(index.regions[0]).toEqual({ value: '🇺🇦', count: 2 });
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
				row(2, 'Moscow Desk', { bias: '🇷🇺', category: 'government', suggestedOfficial: true })
			],
			graph
		);
		expect(multi.regions).toEqual([
			{ value: '🇷🇺', count: 2 },
			{ value: '🇸🇩', count: 1 }
		]);
		const pick = (region: string) =>
			filterIndex(multi.entries, { q: '', region, lang: '', sort: 'name' }).map(
				(entry) => entry.summary.name
			);
		expect(pick('🇷🇺')).toEqual(['Moscow Desk', 'Sudan Watch']);
		expect(pick('🇸🇩')).toEqual(['Sudan Watch']);
		expect(multi.byId.get(1)!.summary).toMatchObject({ category: 'osint', official: false });
		expect(multi.byId.get(2)!.summary).toMatchObject({ category: 'government', official: true });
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
		expect(names({ lang: 'German' })).toEqual(['Militär News']);
		expect(names({ q: 'MILITAR' })).toEqual(['Militär News']);
		expect(names({ q: 'front daily' })).toEqual(['Map Watch']);
		expect(names({ q: 'nothing here' })).toEqual([]);
	});

	test('relevance ranks title matches above description matches', () => {
		expect(names({ q: 'front', sort: 'relevance' })).toEqual(['Front Report', 'Map Watch']);
	});
});
