import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

const originalFetch = globalThis.fetch;
const saved = {
	base: process.env.API_BASE_URL,
	token: process.env.TELEGRAM_BOT_TOKEN
};
const calls: { method: string; url: string; body?: unknown; auth?: string }[] = [];

function mockApi(response: unknown) {
	calls.length = 0;
	globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
		calls.push({
			method: init?.method ?? 'GET',
			url: String(input),
			body: init?.body ? JSON.parse(String(init.body)) : undefined,
			auth: (init?.headers as Record<string, string>)?.authorization
		});
		return { ok: true, json: async () => response } as Response;
	}) as typeof fetch;
}

describe('Newsmix data API client', () => {
	beforeEach(() => {
		process.env.API_BASE_URL = 'http://data.test';
		process.env.TELEGRAM_BOT_TOKEN = 'bot-token';
		delete process.env.BACKEND_API_KEY;
	});

	test('reads channels through the sources endpoint with filters', async () => {
		mockApi({ sources: [{ channelid: 42, channelname: 'News', avatarfileid: null }] });
		const { listSources } = await import('#lib/server/newsmix/newsmixApi.js');
		const rows = await listSources({ name: 'News', bias: '🇺🇦' });
		expect(rows[0]).toMatchObject({ channelId: 42, channelName: 'News' });
		expect(calls[0].url).toContain('/newsmix/sources?');
		expect(calls[0].url).toContain('name=News');
		expect(calls[0].auth).toBe('Bearer bot-token');
	});

	test('nests pending edits and creations for the moderation page', async () => {
		mockApi({
			edits: [
				{
					id: 3,
					userid: 'u1',
					channelid: 42,
					sourcechannelname: 'News',
					avatarfileid: 'f1',
					avatarfilekey: 'avatars/f1'
				}
			],
			creations: [{ id: 4, userid: 'u1', channelname: 'New' }]
		});
		const { listPending } = await import('#lib/server/newsmix/newsmixApi.js');
		const { edits, creations } = await listPending('u1');
		expect(edits[0].edit.channelName).toBeUndefined();
		expect(edits[0].source.channelName).toBe('News');
		expect(edits[0].editAvatarFile.key).toBe('avatars/f1');
		expect(creations[0].creation.channelName).toBe('New');
		expect(calls[0].url).toContain('/newsmix/pending?');
	});

	test('resolves users and sessions for Newsmix login', async () => {
		mockApi({ user: { id: 'u1', telegramid: 42, isadmin: true } });
		const { getUser } = await import('#lib/server/newsmix/newsmixApi.js');
		const user = await getUser({ telegramId: 42 });
		expect(user).toMatchObject({ id: 'u1', telegramId: 42, isAdmin: true });
		expect(calls[0].url).toContain('/newsmix/user?telegramId=42');

		mockApi({ session: { id: 's1', userid: 'u1' }, user: { id: 'u1', username: 'ana' } });
		const { getSession } = await import('#lib/server/newsmix/newsmixApi.js');
		expect(await getSession('s1')).toMatchObject({
			session: { id: 's1' },
			user: { username: 'ana' }
		});
	});

	test('network endpoints keep ids numeric for the graph', async () => {
		mockApi({
			channels: [{ channelid: 42, channelname: 'News', rating: 3 }],
			edges: [{ citingid: 42, citedid: 7, weight: 2 }],
			stats: [{ channelid: 42, posts: 10 }]
		});
		const { network } = await import('#lib/server/newsmix/newsmixApi.js');
		const graph = await network();
		expect(graph.channels[0]).toMatchObject({ channelId: 42 });
		// Without crawler data, every link is a mention.
		expect(graph.edges[0]).toEqual({
			citing_id: 42,
			cited_id: 7,
			weight: 2,
			forwards: 0,
			mentions: 2
		});
		expect(graph.signals).toEqual([]);
		expect(graph.stats[0]).toEqual({ channel_id: 42, posts: 10 });
	});

	test('favourites filter the source list by id', async () => {
		mockApi({
			sources: [
				{ channelid: 1, channelname: 'A' },
				{ channelid: 2, channelname: 'B' }
			]
		});
		const { listSourcesByIds } = await import('#lib/server/newsmix/newsmixApi.js');
		const rows = await listSourcesByIds([2]);
		expect(rows).toHaveLength(1);
		expect(rows[0].channelId).toBe(2);
	});

	test('API failures are surfaced instead of silently returning empty data', async () => {
		globalThis.fetch = (async () => ({ ok: false, status: 500 })) as typeof fetch;
		const { listSources } = await import('#lib/server/newsmix/newsmixApi.js');
		await expect(listSources()).rejects.toThrow('Newsmix data API GET');
	});

	test('reads channel engagement and keeps missing figures null', async () => {
		mockApi({
			channelId: 42,
			days: 90,
			series: [
				{
					day: 1764547200,
					posts: 3,
					viewed: 3,
					views: 900,
					interactions: 12,
					sampled24: 0,
					views24: 0,
					subscribers: null
				}
			],
			since: 1764547200,
			since24: null,
			summary: { week: { current: { posts: 3, err: 30.5, err24: null, er: 1.3 } } }
		});
		const { channelEngagement } = await import('#lib/server/newsmix/newsmixApi.js');
		const result = await channelEngagement(42);
		expect(calls[0].url).toContain('/newsmix/engagement?');
		expect(calls[0].url).toContain('channelId=42');
		expect(result.series[0]).toMatchObject({ posts: 3, views: 900, subscribers: null });
		expect(result.since24).toBeNull();
		expect(result.summary.week.current).toEqual({ posts: 3, err: 30.5, err24: null, er: 1.3 });
		expect(result.summary.month.previous).toEqual({ posts: 0, err: null, err24: null, er: null });
	});

	test('reads the engagement ranking', async () => {
		mockApi({
			days: 30,
			channels: [
				{ channelId: 7, name: 'A', username: 'a', bias: '', err: 41.2, err24: null, er: 2 }
			]
		});
		const { engagementRanking } = await import('#lib/server/newsmix/newsmixApi.js');
		const result = await engagementRanking();
		expect(new URL(calls[0].url).search).toBe('');
		expect(result.channels[0]).toMatchObject({ channelId: 7, bias: null, err: 41.2, err24: null });
	});

	test('reads a channel history oldest first and drops empty months', async () => {
		mockApi({
			months: [
				{ month: 1706745600, posts: 14, media: { text: 7, image: 4, video: 3 } },
				{ month: 1704067200, posts: 8 },
				{ month: 0, posts: 3 },
				{ month: 1711929600, posts: null }
			]
		});
		const { channelHistory } = await import('#lib/server/newsmix/newsmixApi.js');
		const months = await channelHistory(42);
		expect(calls[0].url).toContain('/newsmix/history?');
		expect(calls[0].url).toContain('channelId=42');
		expect(months).toEqual([
			{ month: 1704067200, posts: 8, media: null },
			{ month: 1706745600, posts: 14, media: { text: 7, image: 4, video: 3 } },
			{ month: 1711929600, posts: 0, media: null }
		]);
	});

	test('uses concrete write endpoints with the right methods', async () => {
		mockApi({ ok: true });
		const api = await import('#lib/server/newsmix/newsmixApi.js');
		await api.insertSource({ channelId: 42, channelName: 'News' });
		await api.replaceBloats(42, ['ad']);
		await api.updateSource(42, { channelName: 'New name' });
		await api.deletePendingEdit(3);
		expect(calls.map((call) => call.method)).toEqual(['POST', 'POST', 'PATCH', 'DELETE']);
		expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
			'/newsmix/source',
			'/newsmix/bloats',
			'/newsmix/source',
			'/newsmix/pending-edit'
		]);
	});
});

afterAll(() => {
	globalThis.fetch = originalFetch;
	const names = {
		base: 'API_BASE_URL',
		token: 'TELEGRAM_BOT_TOKEN'
	};
	for (const [key, value] of Object.entries(saved)) {
		const name = names[key as keyof typeof names];
		if (value === undefined) delete process.env[name];
		else process.env[name] = value;
	}
});
