/** Access control for the MCP server: admins, editors and Max passes. */
import { createHmac } from 'node:crypto';

export interface Caller {
	uid: number;
	source: 'admin' | 'editor' | 'max';
}

function secret(): string {
	return process.env.TELEGRAM_BOT_TOKEN ?? '';
}

const UNLIMITED = ['admin', 'editor', 'max'];

/** Accept a signed access cookie for any level that may use the tools. */
export function verifyPassToken(token: string): Caller | null {
	if (!token) return null;
	const [payload, signature] = token.split('.');
	if (!payload || !signature || !secret()) return null;
	const expected = createHmac('sha256', secret()).update(payload).digest('base64url');
	if (expected !== signature) return null;
	try {
		const value = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
			plan?: string;
			uid?: number;
			exp?: number;
		};
		if (!UNLIMITED.includes(value.plan ?? '')) return null;
		if (typeof value.uid !== 'number' || typeof value.exp !== 'number') return null;
		if (value.exp <= Date.now()) return null;
		return { uid: value.uid, source: value.plan as Caller['source'] };
	} catch {
		return null;
	}
}

/** Backwards-compatible alias used by older clients. */
export const verifyMaxToken = (token: string): number | null => verifyPassToken(token)?.uid ?? null;

export function verifyAdmin(initData: string): number | null {
	if (!initData || !secret()) return null;
	const params = new URLSearchParams(initData);
	const hash = params.get('hash') ?? '';
	params.delete('hash');
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
	const key = createHmac('sha256', 'WebAppData').update(secret()).digest();
	if (createHmac('sha256', key).update(check).digest('hex') !== hash) return null;
	try {
		const user = JSON.parse(params.get('user') ?? 'null');
		const uid = user?.id;
		const admins = (process.env.ADMIN_TELEGRAM_IDS ?? '')
			.split(',')
			.map((value) => Number(value.trim()))
			.filter(Number.isFinite);
		return typeof uid === 'number' && admins.includes(uid) ? uid : null;
	} catch {
		return null;
	}
}

export function authorize(request: Request): Caller | null {
	const bearer = request.headers.get('authorization') ?? '';
	const token = bearer.startsWith('Bearer ') ? bearer.slice(7).trim() : '';
	const pass = verifyPassToken(token);
	if (pass) return pass;
	const admin = verifyAdmin(request.headers.get('x-telegram-init-data') ?? '');
	if (admin) return { uid: admin, source: 'admin' };
	return null;
}
