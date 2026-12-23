import { describe, expect, test } from 'bun:test';
import { buildIndex } from '../../frontend/src/lib/server/newsmix/channels.js';
import { knownChannel } from '../../frontend/src/lib/server/newsmix/suggestions.js';
import type { SourceRow } from '../../frontend/src/lib/server/newsmix/newsmixApi.js';

const row = (channelId: number, channelName: string, username: string | null = null) =>
	({ channelId, channelName, username, bias: '🇺🇦', isActive: true }) as unknown as SourceRow;
const cites = (citing_id: number, cited_id: number, weight: number) => ({
	citing_id,
	cited_id,
	weight
});

const index = buildIndex([row(1, 'One', 'one'), row(2, 'Two', 'two'), row(3, 'Three')], {
	channels: [row(900, 'Outside', 'Outside_News')],
	edges: [
		cites(1, 900, 4),
		cites(2, 900, 9),
		cites(77, 900, 2),
		cites(900, 900, 50),
		cites(1, 2, 3)
	],
	stats: []
});

describe('knownChannel', () => {
	test('counts who cites a channel and names those in the catalogue', () => {
		expect(knownChannel(index, { channelId: 900, username: null })).toEqual({
			listed: null,
			citedBy: 3,
			citations: 15,
			most: [
				{ channelId: 2, name: 'Two', times: 9 },
				{ channelId: 1, name: 'One', times: 4 }
			]
		});
	});

	test('finds the id through the handle, whatever its case', () => {
		expect(knownChannel(index, { channelId: null, username: '@outside_news' }).citedBy).toBe(3);
	});

	test('says when the channel is in the catalogue already', () => {
		const listed = { channelId: 2, name: 'Two' };
		expect(knownChannel(index, { channelId: 2, username: null }).listed).toEqual(listed);
		expect(knownChannel(index, { channelId: 5, username: 'TWO' }).listed).toEqual(listed);
	});

	test('knows nothing about a stranger', () => {
		expect(knownChannel(index, { channelId: null, username: null })).toEqual({
			listed: null,
			citedBy: 0,
			citations: 0,
			most: []
		});
	});
});
