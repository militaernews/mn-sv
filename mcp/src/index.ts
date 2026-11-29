/** HTTP-only MCP server (Streamable HTTP JSON-RPC) for geo drawing and chart creation. */
import { z } from 'zod';
import { authorize, type Caller } from './auth.js';
import { report } from './telemetry.js';
import { TOOLS } from './tools.js';

const port = Number(process.env.PORT ?? 3099);
const PROTOCOL = '2025-06-18';

interface Rpc {
	jsonrpc?: string;
	id?: number | string | null;
	method?: string;
	params?: Record<string, unknown>;
}

function result(id: Rpc['id'], value: unknown) {
	return Response.json({ jsonrpc: '2.0', id, result: value });
}

function fail(id: Rpc['id'], code: number, message: string, status = 200) {
	return Response.json({ jsonrpc: '2.0', id, error: { code, message } }, { status });
}

async function handle(body: Rpc, caller: Caller): Promise<Response> {
	const id = body.id ?? null;
	if (body.method === 'initialize') {
		return result(id, {
			protocolVersion: PROTOCOL,
			capabilities: { tools: { listChanged: false } },
			serverInfo: { name: 'mn-mcp', version: '0.1.0' },
			instructions:
				'Draw on MilitärNews geo maps or create charts. Admins, editors and Max-plan users only.'
		});
	}
	if (body.method === 'notifications/initialized') return new Response(null, { status: 202 });
	if (body.method === 'tools/list') {
		return result(id, {
			tools: TOOLS.map((tool) => ({
				name: tool.name,
				description: tool.description,
				inputSchema: z.toJSONSchema(tool.schema)
			}))
		});
	}
	if (body.method === 'tools/call') {
		const name = body.params?.name;
		const tool = TOOLS.find((item) => item.name === name);
		if (!tool) return fail(id, -32602, `Unknown tool: ${String(name)}`);
		const parsed = tool.schema.safeParse(body.params?.arguments ?? {});
		if (!parsed.success) return fail(id, -32602, 'Invalid tool arguments');
		const value = await tool.run(caller, parsed.data as never);
		await report(caller.uid, caller.source, 'mcp_call', name);
		return result(id, value);
	}
	return fail(id, -32601, `Unknown method: ${String(body.method)}`);
}

Bun.serve({
	port,
	idleTimeout: 60,
	async fetch(request) {
		const url = new URL(request.url);
		if (url.pathname === '/health') return Response.json({ ok: true, service: 'mn-mcp' });
		if (url.pathname !== '/mcp') return new Response('Not found', { status: 404 });

		const caller = authorize(request);
		if (!caller) {
			return Response.json(
				{ error: 'Admin or an active Max pass is required' },
				{ status: 401, headers: { 'WWW-Authenticate': 'Bearer' } }
			);
		}

		let body: Rpc;
		try {
			body = (await request.json()) as Rpc;
		} catch {
			return fail(null, -32700, 'Parse error');
		}
		return handle(body, caller);
	}
});

console.log(`mn-mcp listening on http://localhost:${port}/mcp`);
