import { describe, expect, test } from 'bun:test';
import { buildIndex } from '#lib/server/newsmix/channels.js';
import { connection, OPEN_FIGURES, starts, versusRows } from '#lib/server/newsmix/versus.js';
import type { NetworkGraph, SourceRow } from '#lib/server/newsmix/newsmixApi.js';

const row = (channelId: number, channelName: string, extra: Partial<SourceRow> = {}) =>
	({ channelId, channelName, bias: '🇺🇦', avatarFileId: null, ...extra }) as SourceRow;

const signals = (channelId: number, subscribers: number | null) => ({
	channelId,
	posts: 100,
	corroborated: channelId * 10,
	sourced: 40,
	windowDays: 30,
	computedAt: 1_790_000_000,
	subscribers,
	postsPerDay: 5,
	forwardShare: 0.25,
	lastPostAt: 1_789_999_000
});

const graph: NetworkGraph = {
	channels: [],
	edges: [
		{ citing_id: 1, cited_id: 2, weight: 4 },
		{ citing_id: 3, cited_id: 2, weight: 6 },
		{ citing_id: 3, cited_id: 1, weight: 1 },
		// Quoting oneself is no citing channel.
		{ citing_id: 2, cited_id: 2, weight: 9 }
	],
	stats: [
		{ channel_id: 1, posts: 500 },
		{ channel_id: 2, posts: 50 }
	],
	signals: [signals(1, 1000), signals(2, 4000)]
};
const index = buildIndex(
	[row(1, 'Front Report', { reliability: 4 }), row(2, 'Map Watch'), row(3, 'Desk', { bias: '🇩🇪' })],
	graph
);
const reactions = [
	{ channelId: 1, err: 20, er: 2 },
	{ channelId: 3, err: 35, er: 1 }
];
const find = (rows: ReturnType<typeof versusRows>, key: string) =>
	rows.find((figure) => figure.key === key);

describe('the figures of two channels', () => {
	test('come with the place among all channels that have the figure', () => {
		const rows = versusRows(index, reactions, 1, 2);
		expect(find(rows, 'subscribers')).toEqual({
			key: 'subscribers',
			a: 1000,
			b: 4000,
			placeA: 2,
			placeB: 1,
			of: 2
		});
		expect(find(rows, 'citing')).toMatchObject({ a: 1, b: 2 });
		// Only one of the two was measured: its place still counts.
		expect(find(rows, 'err')).toEqual({
			key: 'err',
			a: 20,
			b: null,
			placeA: 2,
			placeB: null,
			of: 2
		});
		expect(find(rows, 'original')).toMatchObject({ a: 75, b: 75 });
		expect(find(rows, 'score')).toMatchObject({ a: 4, b: null });
	});

	test('leave out what neither of them has', () => {
		const keys = versusRows(index, [], 1, 2).map((figure) => figure.key);
		expect(keys).not.toContain('err');
		expect(keys).toContain('perDay');
	});

	test('are only the public ones without a pass', () => {
		const rows = versusRows(index, reactions, 1, 2, OPEN_FIGURES);
		expect(rows.map((figure) => figure.key)).toEqual(['subscribers', 'cited', 'posts']);
	});

	test('are empty for a channel that is gone', () => {
		expect(versusRows(index, reactions, 1, 99)).toEqual([]);
	});
});

describe('around two channels', () => {
	test('names who cites both, by how often', async () => {
		const links = await connection(index, 1, 2);
		expect(links).toMatchObject({ aCitesB: 4, bCitesA: 0, onlyA: 0, both: 1, onlyB: 0 });
		expect(links.shared.map(({ channel, citations }) => [channel.name, citations])).toEqual([
			['Desk', 7]
		]);
	});

	test('suggests a pair per country with at least two channels', async () => {
		const pairs = await starts(index);
		expect(pairs.map((pair) => [pair.region, pair.a.name, pair.b.name])).toEqual([
			['🇺🇦', 'Map Watch', 'Front Report']
		]);
	});
});
