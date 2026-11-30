import { afterAll, beforeEach, describe, expect, test } from 'bun:test';

const originalFetch = globalThis.fetch;
const saved = {
	base: process.env.API_BASE_URL,
	key: process.env.BACKEND_API_KEY,
	token: process.env.TELEGRAM_BOT_TOKEN
};
let last: { url: string; headers: Record<string, string>; signal: unknown };

function mock(response: Partial<Response> = { ok: true, json: async () => ({}) }) {
	last = { url: '', headers: {}, signal: undefined };
	globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
		last = {
			url: String(url),
			headers: { ...(init?.headers as Record<string, string>) },
			signal: init?.signal
		};
		return response as Response;
	}) as typeof fetch;
}

describe('shared backend client', () => {
	beforeEach(() => {
		process.env.API_BASE_URL = 'http://data.test/';
		process.env.BACKEND_API_KEY = 'shared-key';
		process.env.TELEGRAM_BOT_TOKEN = 'bot-token';
		mock();
	});

	test('sends one credential set to both backend flavours', async () => {
		const { backendJson } = await import('../../frontend/src/lib/server/core/backend.js');
		await backendJson('/health');
		expect(last.url).toBe('http://data.test/health');
		expect(last.headers.authorization).toBe('Bearer shared-key');
		expect(last.headers['x-api-key']).toBe('shared-key');
		expect(last.signal).toBeDefined();
	});

	test('falls back to the bot token and keeps caller headers', async () => {
		delete process.env.BACKEND_API_KEY;
		const { backendJson } = await import('../../frontend/src/lib/server/core/backend.js');
		await backendJson('/event', {
			method: 'POST',
			headers: { 'x-custom': 'yes' },
			body: JSON.stringify({ kind: 'test' })
		});
		expect(last.headers.authorization).toBe('Bearer bot-token');
		expect(last.headers['x-api-key']).toBe('bot-token');
		expect(last.headers['x-custom']).toBe('yes');
		expect(last.headers['content-type']).toBe('application/json');
	});

	test('builds query parameters once for every app', async () => {
		const { backendJson } = await import('../../frontend/src/lib/server/core/backend.js');
		await backendJson('/role', { query: { subject: 'email:A B@example.com', empty: '' } });
		expect(last.url).toBe('http://data.test/role?subject=email%3AA+B%40example.com');
	});

	test('passes the client address through for viz rate limits', async () => {
		const { backendFetch } = await import('../../frontend/src/lib/server/core/backend.js');
		await backendFetch('/api/collections', {}, '203.0.113.7');
		expect(last.headers['x-forwarded-for']).toBe('203.0.113.7');
	});

	test('does not overwrite a multipart content type', async () => {
		const { backendFetch } = await import('../../frontend/src/lib/server/core/backend.js');
		const form = new FormData();
		form.append('file', new Blob(['x']));
		await backendFetch('/api/search/image', { method: 'POST', body: form });
		expect(last.headers['content-type']).toBeUndefined();
	});

	test('surfaces a labelled error for a failed JSON call', async () => {
		globalThis.fetch = (async () => ({ ok: false, status: 503 })) as typeof fetch;
		const { backendJson } = await import('../../frontend/src/lib/server/core/backend.js');
		await expect(backendJson('/health', {}, 'Newsmix data API')).rejects.toThrow(
			'Newsmix data API GET /health: 503'
		);
	});

	test('proxy turns an unreachable backend into a clean 502', async () => {
		globalThis.fetch = (async () => {
			throw new Error('offline');
		}) as typeof fetch;
		const { proxyToBackend } = await import('../../frontend/src/lib/server/core/backend.js');
		const response = await proxyToBackend('/api/collections');
		expect(response.status).toBe(502);
		expect(await response.json()).toEqual({ error: 'Backend unreachable' });
	});
});

afterAll(() => {
	globalThis.fetch = originalFetch;
	for (const [key, value] of Object.entries({
		API_BASE_URL: saved.base,
		BACKEND_API_KEY: saved.key,
		TELEGRAM_BOT_TOKEN: saved.token
	})) {
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
});
