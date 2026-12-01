/** Fire-and-forget telemetry. Every call is best-effort and never affects the response. */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readAccess, requestRole } from '../auth/access.js';
import { readSession } from '../auth/auth.js';
import {
	fetchTelemetry,
	readTelemetry,
	recordEvent,
	roleSubject,
	type Telemetry
} from '../data/dataApi.js';

type Cookies = import('@sveltejs/kit').Cookies;

/** What a login event records about the identity, so the admin console can tell
 * who a user id belongs to. Pure. */
export function loginDetail(session: {
	provider: 'google' | 'telegram';
	sub: string;
	name: string;
	email?: string | null;
}): Record<string, string> {
	return { subject: roleSubject(session), name: session.name, provider: session.provider };
}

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

/** Counters the MCP process writes locally; zero when it runs on another machine. */
export async function readMcpUsage(): Promise<{ calls: number; exports: number }> {
	try {
		const raw = await readFile(resolve(process.cwd(), 'mcp/.mcp-usage.json'), 'utf8');
		const store = JSON.parse(raw) as Record<string, { call?: number[]; export?: number[] }>;
		const rows = Object.values(store);
		return {
			calls: rows.reduce((sum, row) => sum + (row.call?.length ?? 0), 0),
			exports: rows.reduce((sum, row) => sum + (row.export?.length ?? 0), 0)
		};
	} catch {
		return { calls: 0, exports: 0 };
	}
}

/** Admin view: data-API events plus the MCP process's local counters when available.
 * `strict` rethrows backend failures instead of returning an empty window. */
export async function readAdminTelemetry(
	days = 14,
	{ strict = false }: { strict?: boolean } = {}
): Promise<AdminTelemetry> {
	const [telemetry, local] = await Promise.all([
		strict ? fetchTelemetry(days) : readTelemetry(days),
		readMcpUsage()
	]);
	// Events are the portable source of truth when MCP runs elsewhere (e.g. Vercel).
	const count = (kind: string) => telemetry.byKind.find(([key]) => key === kind)?.[1] ?? 0;
	const mcp = {
		calls: Math.max(local.calls, count('mcp_call')),
		exports: Math.max(local.exports, count('mcp_export'))
	};
	return { ...telemetry, mcp };
}
