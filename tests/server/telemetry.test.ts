import { describe, expect, test } from 'bun:test';

const calls: { url: string; method: string; body?: unknown; auth?: string | null }[] = [];
const originalFetch = globalThis.fetch;
const originalBase = process.env.API_BASE_URL;
const originalToken = process.env.TELEGRAM_BOT_TOKEN;
const originalKey = process.env.BACKEND_API_KEY;

function mockApi(response: unknown = { ok: true }) {
	calls.length = 0;
	globalThis.fetch = (async (url: string, init?: RequestInit) => {
		calls.push({
			url: String(url),
			method: init?.method ?? 'GET',
			body: init?.body ? JSON.parse(String(init.body)) : undefined,
			auth: (init?.headers as Record<string, string>)?.authorization
		});
		return { ok: true, json: async () => response } as Response;
	}) as typeof fetch;
}

describe('telemetry and invite API client', () => {
	test('records events with the shared bearer token', async () => {
		mockApi();
		process.env.API_BASE_URL = 'http://data.test';
		process.env.TELEGRAM_BOT_TOKEN = 'bot-token';
		delete process.env.BACKEND_API_KEY;
		const { recordEvent } = await import('#lib/server/data/dataApi.js');
		await recordEvent({ uid: 7, role: 'editor', kind: 'app_open', target: '/viz' });
		expect(calls).toHaveLength(1);
		expect(calls[0].url).toBe('http://data.test/event');
		expect(calls[0].method).toBe('POST');
		expect(calls[0].body).toMatchObject({ uid: 7, role: 'editor', kind: 'app_open' });
		expect(calls[0].auth).toBe('Bearer bot-token');
	});

	test('reads a telemetry window and falls back to an empty shape on failure', async () => {
		process.env.API_BASE_URL = 'http://data.test';
		const { readTelemetry } = await import('#lib/server/data/dataApi.js');
		mockApi({ total: 3, series: [], byKind: [], byRole: [], byTarget: [], recent: [] });
		expect((await readTelemetry(7)).total).toBe(3);
		expect(calls[0].url).toBe('http://data.test/telemetry?days=7');

		globalThis.fetch = (async () => {
			throw new Error('offline');
		}) as typeof fetch;
		const empty = await readTelemetry(3);
		expect(empty.total).toBe(0);
		expect(empty.series).toHaveLength(3);
	});

	test('creates, reads, redeems and revokes editor invites', async () => {
		process.env.API_BASE_URL = 'http://data.test';
		const api = await import('#lib/server/data/dataApi.js');
		mockApi();
		await api.createEditorInvite('code1234', 42, 1, 7);
		expect(calls[0].url).toBe('http://data.test/editor-invite');
		expect(calls[0].body).toMatchObject({ code: 'code1234', telegramId: 42, createdBy: 1 });

		mockApi({ telegramId: 42, expiresAt: 1, createdAt: 0, createdBy: 1 });
		expect((await api.getEditorInvite('code1234'))?.code).toBe('code1234');

		mockApi();
		expect(await api.redeemEditorInvite('code1234', 42)).toBe(true);
		expect(calls[0].url).toBe('http://data.test/editor-invite/redeem');

		mockApi();
		await api.revokeEditorInvite('code1234');
		expect(calls[0].url).toBe('http://data.test/editor-invite/revoke');
	});

	test('does nothing when no data API is configured', async () => {
		delete process.env.API_BASE_URL;
		const api = await import('#lib/server/data/dataApi.js');
		mockApi();
		await api.recordEvent({ kind: 'login' });
		expect(await api.getEditorInvite('code1234')).toBeNull();
		expect(calls).toHaveLength(0);
	});
});

describe('telemetry helpers', () => {
	test('loginDetail names the identity behind a sign-in', async () => {
		const { loginDetail } = await import('#lib/server/telemetry/telemetry.js');
		expect(loginDetail({ provider: 'telegram', sub: '42', name: 'Ada' })).toEqual({
			subject: 'tg:42',
			name: 'Ada',
			provider: 'telegram'
		});
		expect(
			loginDetail({ provider: 'google', sub: 'x', name: 'Ada', email: ' Ada@Example.org ' })
		).toMatchObject({ subject: 'email:ada@example.org', provider: 'google' });
	});

	test('readAdminTelemetry merges the MCP counters with the recorded events', async () => {
		process.env.API_BASE_URL = 'http://data.test';
		mockApi({
			total: 2,
			series: [],
			byKind: [
				['mcp_call', 5],
				['mcp_export', 1],
				['app_open', 9]
			],
			byRole: [],
			byTarget: [],
			recent: []
		});
		const { readAdminTelemetry } = await import('#lib/server/telemetry/telemetry.js');
		const telemetry = await readAdminTelemetry(7);
		expect(calls[0].url).toBe('http://data.test/telemetry?days=7');
		expect(telemetry.total).toBe(2);
		expect(telemetry.mcp).toEqual({ calls: 5, exports: 1 });
	});
});

// Restore globals for other test files in the same process.
const { afterAll } = await import('bun:test');
afterAll(() => {
	globalThis.fetch = originalFetch;
	for (const [key, value] of Object.entries({
		API_BASE_URL: originalBase,
		TELEGRAM_BOT_TOKEN: originalToken,
		BACKEND_API_KEY: originalKey
	})) {
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
});
