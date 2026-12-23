import { describe, expect, test } from 'bun:test';
import { buildIndex } from '#lib/server/newsmix/channels.js';
import type { NetworkGraph, SourceRow } from '#lib/server/newsmix/newsmixApi.js';
import { standings, typical } from '#lib/server/newsmix/standing.js';

const rows = Array.from(
	{ length: 12 },
	(_, i) =>
		({
			channelId: i + 1,
			channelName: `Channel ${i + 1}`,
			bias: i < 7 ? '🇺🇦' : '🇩🇪',
			language: i % 2 ? 'German' : 'English',
			avatarFileId: null
		}) as SourceRow
);
const graph: NetworkGraph = {
	channels: [],
	edges: rows.slice(1).map((row, i) => ({
		citing_id: Number(row.channelId),
		cited_id: 1,
		weight: i + 1
	})),
	stats: rows.map((row) => ({ channel_id: Number(row.channelId), posts: 10 })),
	signals: rows.map((row) => ({
		channelId: Number(row.channelId),
		posts: 100,
		corroborated: Number(row.channelId) * 5,
		sourced: 40,
		windowDays: 14,
		computedAt: 1_790_000_000,
		subscribers: Number(row.channelId) * 1000,
		postsPerDay: 5,
		forwardShare: 0.25
	}))
};
const index = buildIndex(rows, graph);
const reactions = [1, 2, 3].map((channelId) => ({
	channelId,
	err: channelId * 10,
	err24: null,
	er: 2
}));
const entry = (id: number) => index.byId.get(id)!;

describe('the places of one channel', () => {
	test('are counted among all, in its country and in its language', () => {
		const found = standings(index, reactions, entry(7));
		const of = (scope: keyof typeof found) =>
			found[scope].find((standing) => standing.key === 'subscribers');
		expect(of('all')).toMatchObject({ value: 7000, place: 6, of: 12 });
		expect(of('region')).toMatchObject({ place: 1, of: 7 });
		expect(of('language')).toMatchObject({ place: 3, of: 6 });
	});

	test('leave out figures that hardly any channel has', () => {
		const keys = standings(index, reactions, entry(1)).all.map((standing) => standing.key);
		expect(keys).not.toContain('err');
		expect(keys).toContain('cited');
	});

	test('need a country and a language to be counted there', () => {
		const lost = buildIndex(
			rows.map((row) => ({ ...row, bias: null, language: null }) as SourceRow),
			graph
		);
		const found = standings(lost, reactions, lost.byId.get(1)!);
		expect(found.all.length).toBeGreaterThan(0);
		expect(found.region).toEqual([]);
		expect(found.language).toEqual([]);
	});
});

test('what is typical is the middle of what was measured', () => {
	expect(typical(index, reactions)).toEqual({
		err: 20,
		err24: null,
		er: 2,
		original: 75,
		corroborated: 35,
		sourced: 40
	});
});
