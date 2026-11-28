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
});
