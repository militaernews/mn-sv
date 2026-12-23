import { describe, expect, test } from 'bun:test';
import { buildIndex } from '../../frontend/src/lib/server/newsmix/channels.js';
import {
	askedIn,
	knownChannel,
	lookUp
} from '../../frontend/src/lib/server/newsmix/suggestions.js';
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

describe('lookUp', () => {
	const feeds = {
		...index,
		graph: { ...index.graph, routes: [{ fromId: 1, toId: 901, forwards: 5 }] }
	};
	const ask = (asked: { id?: number; username?: string; name?: string }) =>
		lookUp(feeds, {
			channelId: asked.id ?? null,
			username: asked.username ?? null,
			name: asked.name ?? null
		});

	test('finds a channel that is listed by its handle, whatever the spelling', async () => {
		const found = await ask({ username: '@ONE', name: 'Two' });
		expect(found.listed).toMatchObject({ channelId: 1, name: 'One' });
		expect(found.seen).toBeNull();
		// Nothing else to look at once it is clear which one it is.
		expect(found.similar).toEqual([]);
	});

	test('fills in what is known from posts, with the countries of those who cite it', async () => {
		expect(await ask({ username: 'outside_news' })).toEqual({
			listed: null,
			own: false,
			seen: { channelId: 900, name: 'Outside', username: 'Outside_News' },
			citedBy: 3,
			citations: 15,
			countries: ['🇺🇦'],
			similar: []
		});
		expect((await ask({ id: 900 })).seen?.name).toBe('Outside');
	});

	test('tells the own feeds apart and knows nothing about the rest', async () => {
		expect((await ask({ id: 901 })).own).toBe(true);
		expect(await ask({ username: 'nobody' })).toMatchObject({
			listed: null,
			own: false,
			seen: null,
			citedBy: 0,
			countries: []
		});
	});

	test('lists channels that go by a name', async () => {
		expect((await ask({ name: 'thre' })).similar.map((channel) => channel.name)).toEqual(['Three']);
		expect((await ask({ name: 'th' })).similar).toEqual([]);
	});
});

test('askedIn reads only what can be an id', () => {
	const read = (query: string) => askedIn(new URLSearchParams(query));
	expect(read('id=-1001240262412&username=x')).toEqual({
		channelId: -1_001_240_262_412,
		username: 'x',
		name: null
	});
	expect(read('id=1e9&name=Front').channelId).toBeNull();
});
