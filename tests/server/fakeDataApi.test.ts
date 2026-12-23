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

	test('fails or answers differently when told so over HTTP', async () => {
		await post('/_mock', { path: '/health', status: 503 });
		expect((await get('/health')).status).toBe(503);
		expect((await get('/health')).status).toBe(200);
		await post('/_mock', { path: '/roles', json: { roles: [] }, times: 1 });
		expect(await (await get('/roles')).json()).toEqual({ roles: [] });
		// Talking to the fake itself is not a request of the site.
		expect(api!.requests.map((request) => request.path)).not.toContain('/_mock');
	});
});

describe('fake admin answers', () => {
	const json = async (path: string) => (await get(path)).json();

	test('users, one user and the telemetry count the same events', async () => {
		const { users } = await json('/admin/users?limit=500');
		const telemetry = await json('/telemetry?days=90');
		expect(users.length).toBeGreaterThan(20);
		expect(telemetry.uniqueUsers).toBeLessThanOrEqual(users.length);
		expect(telemetry.series).toHaveLength(90);
		const detail = await json(`/admin/user?uid=${users[0].uid}`);
		expect(detail).toMatchObject({ uid: users[0].uid, events: users[0].events });
		expect(detail.history.length).toBeLessThanOrEqual(100);
		// Somebody nobody has seen is an empty record, like in the real API.
		expect(await json('/admin/user?uid=5')).toMatchObject({ events: 0, firstAt: null, login: {} });
	});

	test('searches users by name, address and number', async () => {
		const names = async (q: string) =>
			(await json(`/admin/users?q=${q}`)).users.map(
				(user: { login: { name?: string } }) => user.login.name
			);
		expect(await names('zrazok')).toEqual(['Taras Zrazok']);
		expect(await names('ada@example')).toEqual(['Ada Beispiel']);
		expect(await names('nobody-here')).toEqual([]);
	});

	test('roles and invites change like in the real API', async () => {
		await post('/role', { subject: 'tg:990000000777', role: 'editor' });
		const subjects = async () =>
			(await json('/roles')).roles.map((role: { subject: string }) => role.subject);
		expect(await subjects()).toContain('tg:990000000777');
		await post('/role', { subject: 'tg:990000000777', role: '' });
		expect(await subjects()).not.toContain('tg:990000000777');

		await post('/editor-invite', {
			code: 'demo-new',
			telegramId: 990000000778,
			createdBy: 1,
			days: 2
		});
		const [invite] = (await json('/editor-invites')).invites;
		expect(invite).toMatchObject({ code: 'demo-new', revokedAt: null });
		expect(invite.expiresAt - invite.createdAt).toBe(2 * 86_400);
		await post('/editor-invite/revoke', { code: 'demo-new' });
		expect((await json('/editor-invites')).invites[0].revokedAt).toBeGreaterThan(0);
	});

	test('pages through the collector sources and moves them', async () => {
		const page = await json('/admin/collectors/sources?api_id=none');
		expect(page).toMatchObject({ total: 5, page: 0, pageSize: 50 });
		const ids = page.sources.map((source: { channelId: number }) => source.channelId);
		const moved = await post('/admin/collectors/assign', { channel_ids: ids, api_id: 99000002 });
		expect(await moved.json()).toEqual({ moved: 5, apiId: 99000002 });
		expect(await json('/admin/collectors')).toMatchObject({ unassigned: 0 });
		const unknown = await post('/admin/collectors/assign', { channel_ids: ids, api_id: 1 });
		expect(unknown.status).toBe(400);
	});
});
