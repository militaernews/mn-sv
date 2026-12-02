/** The litfass bridge: public pass-through and the manager call made on behalf of the viewer. */
import { afterEach, describe, expect, test } from 'bun:test';
import { ANONYMOUS, type Viewer } from '#lib/rights.js';
import {
	callAsViewer,
	forward,
	litfassUid,
	telegramUid,
	type LitfassEnv
} from '#lib/server/litfass.js';
import { POST as managerPost } from '../../frontend/src/routes/api/litfass/+server.js';

const ENV: LitfassEnv = { origin: 'https://ads.example.test', siteToken: 'site-secret' };

const telegramViewer: Viewer = {
	...ANONYMOUS,
	signedIn: true,
	id: '4242',
	sub: '4242',
	provider: 'telegram',
	name: 'José 🛰',
	username: 'jose_news'
};
const googleViewer: Viewer = {
	...ANONYMOUS,
	signedIn: true,
	id: 'someone@example.test',
	sub: '1234567890',
	provider: 'google',
	name: 'Someone',
	email: 'someone@example.test'
};

interface Seen {
	url: string;
	method: string;
	headers: Headers;
	body: string;
}

const realFetch = globalThis.fetch;
let seen: Seen[] = [];

function stubFetch(response: () => Response = () => Response.json({ ok: true })) {
	seen = [];
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const body = init?.body;
		seen.push({
			url: String(input),
			method: init?.method ?? 'GET',
			headers: new Headers(init?.headers),
			body:
				body == null
					? ''
					: typeof body === 'string'
						? body
						: new TextDecoder().decode(body as ArrayBuffer)
		});
		return response();
	}) as typeof fetch;
}

afterEach(() => {
	globalThis.fetch = realFetch;
	delete process.env.LITFASS_API_ORIGIN;
	delete process.env.LITFASS_SITE_TOKEN;
});

describe('telegramUid', () => {
	test('only Telegram sign-ins have a uid', () => {
		expect(telegramUid(telegramViewer)).toBe(4242);
		expect(telegramUid(googleViewer)).toBeNull();
		expect(telegramUid(ANONYMOUS)).toBeNull();
		expect(telegramUid({ ...telegramViewer, sub: 'not-a-number' })).toBeNull();
		expect(telegramUid(undefined)).toBeNull();
	});
});

describe('litfassUid', () => {
	test('Telegram keeps its id; Google gets a stable negative id', () => {
		expect(litfassUid(telegramViewer)).toBe(4242);
		const google = litfassUid(googleViewer)!;
		expect(google).toBeLessThan(0);
		expect(Number.isSafeInteger(google)).toBe(true);
		expect(litfassUid({ ...googleViewer })).toBe(google);
		expect(litfassUid({ ...googleViewer, sub: 'someone-else' })).not.toBe(google);
		expect(litfassUid(ANONYMOUS)).toBeNull();
		expect(litfassUid(undefined)).toBeNull();
	});
});

describe('forward', () => {
	test('passes feeds through with the query and only safe headers', async () => {
		stubFetch(
			() =>
				new Response('{"version":1,"ads":[]}', {
					headers: {
						'content-type': 'application/json',
						'cache-control': 'public, max-age=300',
						'set-cookie': 'leak=1',
						'access-control-allow-origin': '*'
					}
				})
		);
		const request = new Request('https://site.test/litfass/v1/feed/abc?lang=de', {
			headers: {
				accept: 'application/json',
				cookie: 'mn-session=secret',
				authorization: 'Bearer nope',
				'x-litfass-site-token': 'forged',
				'x-litfass-uid': '1',
				'x-telegram-init-data': 'user=1&hash=abc'
			}
		});
		const response = await forward(request, 'v1/feed/abc', ENV);
		expect(response.status).toBe(200);
		expect(seen).toHaveLength(1);
		expect(seen[0].url).toBe('https://ads.example.test/litfass/v1/feed/abc?lang=de');
		expect(seen[0].headers.get('accept')).toBe('application/json');
		expect(seen[0].headers.get('x-telegram-init-data')).toBe('user=1&hash=abc');
		for (const name of ['cookie', 'authorization', 'x-litfass-site-token', 'x-litfass-uid'])
			expect(seen[0].headers.get(name)).toBeNull();
		expect(response.headers.get('cache-control')).toBe('public, max-age=300');
		expect(response.headers.get('access-control-allow-origin')).toBe('*');
		expect(response.headers.get('set-cookie')).toBeNull();
	});

	test('forwards event bodies', async () => {
		stubFetch();
		const request = new Request('https://site.test/litfass/v1/event/abc', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ad: 'x', event: 'view' })
		});
		await forward(request, 'v1/event/abc', ENV);
		expect(seen[0].method).toBe('POST');
		expect(JSON.parse(seen[0].body)).toEqual({ ad: 'x', event: 'view' });
	});

	test('rejects odd paths and reports a missing origin', async () => {
		stubFetch();
		const request = new Request('https://site.test/litfass/v1/x');
		for (const path of [
			'v1/../admin',
			'v1/feed/%2e%2e',
			'v2/feed/a',
			'v1/feed/a?b',
			'//evil.test/v1'
		])
			expect((await forward(request, path, ENV)).status).toBe(404);
		expect(seen).toHaveLength(0);
		const missing = await forward(request, 'v1/feed/a', { origin: '', siteToken: '' });
		expect(missing.status).toBe(503);
		expect(await missing.json()).toEqual({ ok: false, error: 'api_not_configured' });
	});

	test('an unreachable server is a 502', async () => {
		globalThis.fetch = (async () => {
			throw new TypeError('connection refused');
		}) as unknown as typeof fetch;
		const response = await forward(new Request('https://site.test/x'), 'v1/feed/a', ENV);
		expect(response.status).toBe(502);
	});
});

describe('callAsViewer', () => {
	test('vouches for a Telegram user with the shared token', async () => {
		stubFetch();
		const response = await callAsViewer(telegramViewer, { action: 'me' }, ENV);
		expect(response.status).toBe(200);
		expect(seen[0].url).toBe('https://ads.example.test/litfass/v1/admin/ui');
		expect(seen[0].method).toBe('POST');
		expect(seen[0].headers.get('x-litfass-site-token')).toBe('site-secret');
		expect(seen[0].headers.get('x-litfass-uid')).toBe('4242');
		expect(seen[0].headers.get('x-litfass-username')).toBe('jose_news');
		expect(decodeURIComponent(seen[0].headers.get('x-litfass-name') ?? '')).toBe('José 🛰');
		expect(JSON.parse(seen[0].body)).toEqual({ action: 'me' });
	});

	test('Google sign-ins reach the server with their site id', async () => {
		stubFetch();
		const response = await callAsViewer(googleViewer, { action: 'me' }, ENV);
		expect(response.status).toBe(200);
		expect(seen[0].headers.get('x-litfass-uid')).toBe(String(litfassUid(googleViewer)));
	});

	test('signed-out and unconfigured calls never reach the server', async () => {
		stubFetch();
		const anonymous = await callAsViewer(ANONYMOUS, { action: 'me' }, ENV);
		expect(anonymous.status).toBe(401);
		const noToken = await callAsViewer(telegramViewer, { action: 'me' }, { ...ENV, siteToken: '' });
		expect(noToken.status).toBe(503);
		expect(seen).toHaveLength(0);
	});
});

describe('POST /api/litfass', () => {
	const call = (viewer: Viewer, body: string) =>
		managerPost({
			request: new Request('https://site.test/api/litfass', { method: 'POST', body }),
			locals: { viewer }
		} as unknown as Parameters<typeof managerPost>[0]);

	test('needs an action and reads the env', async () => {
		process.env.LITFASS_API_ORIGIN = 'https://ads.example.test/';
		process.env.LITFASS_SITE_TOKEN = 'site-secret';
		stubFetch();
		expect((await call(telegramViewer, '{}')).status).toBe(400);
		expect((await call(telegramViewer, 'not json')).status).toBe(400);
		const response = await call(telegramViewer, JSON.stringify({ action: 'list_ads' }));
		expect(response.status).toBe(200);
		expect(seen[0].url).toBe('https://ads.example.test/litfass/v1/admin/ui');
	});

	test('a signed-out visitor gets 401', async () => {
		stubFetch();
		expect((await call(ANONYMOUS, JSON.stringify({ action: 'me' }))).status).toBe(401);
		expect(seen).toHaveLength(0);
	});
});
