/** The fake data API is test infrastructure itself: its state, overrides and
 * request log are what every other frontend test asserts against. */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { startFakeDataApi, type FakeDataApi } from '../support/fakeDataApi.js';

let api: FakeDataApi | undefined;

const post = (path: string, body: unknown) =>
	fetch(`${api!.url}${path}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
const get = (path: string) => fetch(`${api!.url}${path}`);

beforeEach(() => {
	api = startFakeDataApi(0);
});

afterEach(() => {
	api?.stop(true);
	api = undefined;
});

describe('fake data API', () => {
	test('records requests with their query and JSON body', async () => {
		await get('/newsmix/sources?id=42');
		await post('/event', { kind: 'app_open', target: '/newsmix' });
		expect(api!.requests).toHaveLength(2);
		expect(api!.requests[0]).toMatchObject({ method: 'GET', path: '/newsmix/sources' });
		expect(api!.requests[0].query).toEqual({ id: '42' });
		expect(api!.requests[1]).toMatchObject({
			method: 'POST',
			path: '/event',
			body: { kind: 'app_open', target: '/newsmix' }
		});
	});

	test('keeps favourites per user across calls', async () => {
		const ids = async () => (await (await get('/favorites?userId=dev')).json()).ids;
		expect(await ids()).toEqual([]);
		await post('/favorite', { userId: 'dev', channelId: 42 });
		await post('/favorite', { userId: 'dev', channelId: 43 });
		expect(await ids()).toEqual([42, 43]);
		await fetch(`${api!.url}/favorite`, {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ userId: 'dev', channelId: 42 })
		});
		expect(await ids()).toEqual([43]);
		// Another user keeps their own set.
		expect(await (await get('/favorites?userId=other')).json()).toEqual({ ids: [] });
	});

	test('rejects a favourite without a user or channel', async () => {
		const response = await post('/favorite', { userId: 'dev' });
		expect(response.status).toBe(400);
	});

	test('records telemetry events', async () => {
		await post('/event', { uid: 7, kind: 'app_open', target: '/geo' });
		await post('/event', { notAnEvent: true });
		expect(api!.state.events).toEqual([{ uid: 7, kind: 'app_open', target: '/geo' }]);
	});

	test('serves the Newsmix fixtures and filters sources', async () => {
		const sources = async (query: string) =>
			(await (await get(`/newsmix/sources${query}`)).json()).sources as { channelid: number }[];
		const [front] = await sources('?id=42');
		expect(front.channelid).toBe(42);
		expect(await sources('?id=43')).toHaveLength(1);
		expect((await sources('?name=bulk channel 00'))[0].channelid).toBe(1000);
		expect((await sources('?active=true')).length).toBeGreaterThan(200);
		const words = await (await get('/newsmix/words?channelId=42')).json();
		expect(words.words[0]).toEqual({ word: 'ukraine', count: 42, en: 'Ukraine' });
	});

	test('overrides a path once, then falls back to the fixture', async () => {
		api!.override('/newsmix/words', () => Response.json({ words: [], posts: 0 }), 1);
		const first = await (await get('/newsmix/words')).json();
		const second = await (await get('/newsmix/words')).json();
		expect(first.words).toEqual([]);
		expect(second.words.length).toBeGreaterThan(0);
	});

	test('injects failures a test can recover from', async () => {
		api!.fail('/newsmix/overview', 503, 2);
		expect((await get('/newsmix/overview')).status).toBe(503);
		expect((await get('/newsmix/overview')).status).toBe(503);
		expect((await get('/newsmix/overview')).status).toBe(200);
	});

	test('reset clears the log, state and overrides', async () => {
		await post('/favorite', { userId: 'dev', channelId: 42 });
		await post('/event', { kind: 'app_open' });
		api!.fail('/newsmix/words', 500, 1);
		api!.reset();
		expect(api!.requests).toHaveLength(0);
		expect(api!.state.favorites.size).toBe(0);
		expect(api!.state.events).toHaveLength(0);
		expect((await get('/newsmix/words')).status).toBe(200);
	});

	test('answers unknown paths with a 404', async () => {
		expect((await get('/not-there')).status).toBe(404);
	});
});
