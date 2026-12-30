import { describe, expect, test } from 'bun:test';
import { alsoCited, groupFigures, inGroup, tally } from '#lib/newsmix/groups.js';

describe('figures of a group of channels', () => {
	test('counts values, most common first, and skips missing ones', () => {
		expect(tally(['osint', null, 'news', 'news', undefined, ''])).toEqual([
			{ value: 'news', count: 2 },
			{ value: 'osint', count: 1 }
		]);
	});

	test('adds up what is known and leaves silent channels out of the daily posts', () => {
		expect(
			groupFigures([
				{ subscribers: 1000, perDay: 4, quietSince: null },
				{ subscribers: null, perDay: null, quietSince: null },
				{ subscribers: 500, perDay: 9, quietSince: 1_700_000_000 }
			])
		).toEqual({ subscriptions: 1500, perDay: 4, quiet: 1 });
		expect(groupFigures([])).toEqual({ subscriptions: 0, perDay: 0, quiet: 0 });
	});

	test('takes the part from one country and of one kind, however the country is stored', () => {
		const channel = { regions: ['🇸🇩', 'ru'], category: 'osint' };
		expect(inGroup(channel, '', '')).toBe(true);
		expect(inGroup(channel, '🇷🇺', '')).toBe(true);
		expect(inGroup(channel, 'RU', '')).toBe(true);
		expect(inGroup(channel, '🇷🇺', 'news')).toBe(false);
		expect(inGroup(channel, '🇺🇦', 'osint')).toBe(false);
		expect(inGroup({ regions: ['UA'], category: null }, '🇺🇦', '')).toBe(true);
	});
});

describe('channels a group cites', () => {
	const edge = (citing_id: number, cited_id: number, weight = 1) => ({
		citing_id,
		cited_id,
		weight
	});

	test('the one more of the group cite comes first, however often one of them does', () => {
		const edges = [edge(1, 10, 50), edge(1, 11), edge(2, 11), edge(9, 12, 99)];
		expect(alsoCited(edges, new Set([1, 2]), 5)).toEqual([
			{ channelId: 11, by: 2 },
			{ channelId: 10, by: 1 }
		]);
	});

	test('never names a channel of the group itself, and keeps to the limit', () => {
		const edges = [edge(1, 2, 9), edge(1, 10, 3), edge(1, 11, 5), edge(2, 12, 4)];
		expect(alsoCited(edges, new Set([1, 2]), 2).map((idea) => idea.channelId)).toEqual([11, 12]);
		expect(alsoCited(edges, new Set(), 2)).toEqual([]);
	});
});
