import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';

const port = 3500 + Math.floor(Math.random() * 300);
const origin = `http://127.0.0.1:${port}`;
const token = '123456:test-bot-token';
const secret = token;
let server: ReturnType<typeof Bun.spawn>;
const usageFile = `/tmp/opencode/mcp-usage-${port}.json`;

function maxToken(plan = 'max', uid = 42) {
	const payload = Buffer.from(JSON.stringify({ plan, uid, exp: Date.now() + 3_600_000 })).toString(
		'base64url'
	);
	const sig = createHmac('sha256', secret).update(payload).digest('base64url');
	return `${payload}.${sig}`;
}

let sessionId = '';

async function rawRpc(method: string, params: unknown, bearer: string, session = '') {
	const headers: Record<string, string> = {
		'content-type': 'application/json',
		accept: 'application/json, text/event-stream',
		authorization: `Bearer ${bearer}`
	};
	if (session) headers['mcp-session-id'] = session;
	const response = await fetch(`${origin}/mcp`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ jsonrpc: '2.0', id: Math.random(), method, params })
	});
	return {
		status: response.status,
		text: await response.text(),
		session: response.headers.get('mcp-session-id')
	};
}

async function rpc(method: string, params: unknown = {}, bearer = maxToken()) {
	if (!sessionId) {
		const init = await rawRpc(
			'initialize',
			{
				protocolVersion: '2025-06-18',
				capabilities: {},
				clientInfo: { name: 'test', version: '1' }
			},
			bearer
		);
		sessionId = init.session ?? '';
		await fetch(`${origin}/mcp`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				accept: 'application/json, text/event-stream',
				authorization: `Bearer ${bearer}`,
				'mcp-session-id': sessionId
			},
			body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })
		});
	}
	return rawRpc(method, params, bearer, sessionId);
}

beforeAll(async () => {
	server = Bun.spawn(['bun', 'src/index.ts'], {
		cwd: import.meta.dir + '/..',
		env: {
			...process.env,
			PORT: String(port),
			TELEGRAM_BOT_TOKEN: token,
			MCP_USAGE_FILE: usageFile
		},
		stdout: 'ignore',
		stderr: 'ignore'
	});
	for (let i = 0; i < 60; i++) {
		try {
			if ((await fetch(`${origin}/health`)).ok) return;
		} catch {}
		await Bun.sleep(100);
	}
	throw new Error('MCP server did not start');
});

afterAll(() => {
	server?.kill();
});

describe('mn-mcp', () => {
	test('rejects unauthenticated callers', async () => {
		const response = await fetch(`${origin}/mcp`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
		});
		expect(response.status).toBe(401);
	});

	test('lists its tools for a Max user', async () => {
		const response = await rpc('tools/list', {}, maxToken());
		expect(response.status).toBe(200);
		expect(response.text).toContain('geo_draw');
		expect(response.text).toContain('charts_create');
		expect(response.text).toContain('mcp_usage');
	});

	test('rejects a free/pro plan token', async () => {
		const response = await rpc('tools/list', {}, maxToken('pro'));
		expect(response.status).toBe(401);
	});

	test('geo_draw returns a shareable URL', async () => {
		const response = await rpc('tools/call', {
			name: 'geo_draw',
			arguments: {
				shapes: [{ type: 'marker', lat: 48.8, lng: 37.9, label: 'Test' }],
				center: { lat: 48.8, lng: 37.9 },
				zoom: 10
			}
		});
		expect(response.status).toBe(200);
		expect(response.text).toContain('/geo?draw=');
	});

	test('charts_create returns an SVG data URL', async () => {
		const response = await rpc('tools/call', {
			name: 'charts_create',
			arguments: {
				title: 'Test',
				type: 'bar',
				labels: ['A', 'B'],
				series: [{ name: 'Values', values: [2, 5] }]
			}
		});
		expect(response.status).toBe(200);
		expect(response.text).toContain('data:image/svg+xml;base64,');
	});

	test('usage is reported', async () => {
		const response = await rpc('tools/call', { name: 'mcp_usage', arguments: {} });
		expect(response.status).toBe(200);
		expect(response.text).toContain('Exports:');
	});

	test('editors and admins are accepted with unlimited quotas', async () => {
		for (const plan of ['editor', 'admin']) {
			const response = await rpc('tools/list', {}, maxToken(plan, 42));
			expect(response.status).toBe(200);
			const usage = await rpc(
				'tools/call',
				{ name: 'mcp_usage', arguments: {} },
				maxToken(plan, 42)
			);
			expect(usage.text).toContain('unlimited');
		}
	});

	test('expired and forged tokens are rejected', async () => {
		const expired = Buffer.from(
			JSON.stringify({ plan: 'max', uid: 42, exp: Date.now() - 1000 })
		).toString('base64url');
		const expiredSig = createHmac('sha256', secret).update(expired).digest('base64url');
		expect((await rpc('tools/list', {}, `${expired}.${expiredSig}`)).status).toBe(401);
		const valid = maxToken('max');
		expect((await rpc('tools/list', {}, `${valid.slice(0, -2)}xx`)).status).toBe(401);
	});

	test('unknown tools and invalid arguments return JSON-RPC errors', async () => {
		const unknown = await rpc('tools/call', { name: 'no_such_tool', arguments: {} });
		expect(unknown.status).toBe(200);
		expect(unknown.text).toContain('Unknown tool');
		const invalid = await rpc('tools/call', { name: 'charts_create', arguments: { title: 'x' } });
		expect(invalid.text).toContain('Invalid tool arguments');
	});

	test('health endpoint reports the service', async () => {
		const response = await fetch(`${origin}/health`);
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ ok: true, service: 'mn-mcp' });
	});
});
