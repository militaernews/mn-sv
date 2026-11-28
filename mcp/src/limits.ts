/** File-backed per-user usage limits. Admins are unlimited; Max passes are rate limited. */
import { readFile, writeFile } from 'node:fs/promises';
import type { Caller } from './auth.js';

const FILE = process.env.MCP_USAGE_FILE ?? '.mcp-usage.json';
const WINDOW = 60 * 60 * 1000;
export const MAX_CALLS_PER_HOUR = Number(process.env.MCP_MAX_CALLS ?? 60);
export const MAX_EXPORTS_PER_HOUR = Number(process.env.MCP_MAX_EXPORTS ?? 10);

type Store = Record<string, { call: number[]; export: number[] }>;
let cache: Store | null = null;

async function load(): Promise<Store> {
	if (cache) return cache;
	try {
		cache = JSON.parse(await readFile(FILE, 'utf8')) as Store;
	} catch {
		cache = {};
	}
	return cache;
}

async function save(store: Store) {
	try {
		await writeFile(FILE, JSON.stringify(store), 'utf8');
	} catch (error) {
		console.error('Could not persist MCP usage:', error);
	}
}

function recent(times: number[]): number[] {
	const cutoff = Date.now() - WINDOW;
	return times.filter((time) => time > cutoff);
}

export async function usage(caller: Caller) {
	if (caller.source === 'admin')
		return { calls: 0, exports: 0, callLimit: Infinity, exportLimit: Infinity };
	const store = await load();
	const row = store[String(caller.uid)] ?? { call: [], export: [] };
	return {
		calls: recent(row.call).length,
		exports: recent(row.export).length,
		callLimit: MAX_CALLS_PER_HOUR,
		exportLimit: MAX_EXPORTS_PER_HOUR
	};
}

/** Reserve one unit; returns false when the limit is reached. */
export async function take(caller: Caller, kind: 'call' | 'export'): Promise<boolean> {
	if (caller.source === 'admin') return true;
	const store = await load();
	const key = String(caller.uid);
	const row = store[key] ?? { call: [], export: [] };
	row.call = recent(row.call);
	row.export = recent(row.export);
	const limit = kind === 'export' ? MAX_EXPORTS_PER_HOUR : MAX_CALLS_PER_HOUR;
	if (row[kind].length >= limit) return false;
	row[kind].push(Date.now());
	store[key] = row;
	await save(store);
	return true;
}
