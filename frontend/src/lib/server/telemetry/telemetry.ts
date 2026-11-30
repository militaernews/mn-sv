/** Fire-and-forget telemetry. Every call is best-effort and never affects the response. */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readAccess, requestRole } from '../auth/access.js';
import { readSession } from '../auth/auth.js';
import { readTelemetry, recordEvent, type Telemetry } from '../data/dataApi.js';

type Cookies = import('@sveltejs/kit').Cookies;

/** Record an event with the acting role and user id, resolved from cookies/Telegram data. */
export async function track(
	request: Request,
	cookies: Cookies,
	kind: string,
	target = '',
	detail: Record<string, unknown> = {}
): Promise<void> {
	const role = requestRole(request, cookies);
	const access = readAccess(cookies);
	const session = readSession(cookies);
	const uid = access?.uid ?? (Number(session?.sub) || 0);
	await recordEvent({ uid, role, kind, target, detail, at: Date.now() });
}

export interface AdminTelemetry extends Telemetry {
	mcp: { calls: number; exports: number };
}

/** Admin view: data-API events plus the MCP process's local counters when available. */
export async function readAdminTelemetry(days = 14): Promise<AdminTelemetry> {
	const telemetry = await readTelemetry(days);
	let mcp = { calls: 0, exports: 0 };
	try {
		const raw = await readFile(resolve(process.cwd(), 'mcp/.mcp-usage.json'), 'utf8');
		const store = JSON.parse(raw) as Record<string, { call: number[]; export: number[] }>;
		const rows = Object.values(store);
		mcp = {
			calls: rows.reduce((sum, row) => sum + (row.call?.length ?? 0), 0),
			exports: rows.reduce((sum, row) => sum + (row.export?.length ?? 0), 0)
		};
	} catch {
		// The MCP process may run on another machine; its counters are optional.
	}
	// Events are the portable source of truth when MCP runs elsewhere (e.g. Vercel).
	const count = (kind: string) => telemetry.byKind.find(([key]) => key === kind)?.[1] ?? 0;
	mcp = {
		calls: Math.max(mcp.calls, count('mcp_call')),
		exports: Math.max(mcp.exports, count('mcp_export'))
	};
	return { ...telemetry, mcp };
}
