import { error, json } from '@sveltejs/kit';
import { verifyTelegram } from '#lib/server/auth/tg.js';
import { issueRoleAccess } from '#lib/server/auth/identity.js';
import { rightsFor } from '#lib/rights.js';

export const prerender = false;

/** Called by the WebApp on launch: the database-backed role becomes the access pass. */
export async function POST({ request, cookies }) {
	const initData = (await request.json().catch(() => ({})))?.initData ?? '';
	const uid = verifyTelegram(String(initData));
	if (uid === null) throw error(401, 'Invalid Telegram launch data');
	const access = await issueRoleAccess(cookies, {
		provider: 'telegram',
		sub: String(uid)
	}).catch(() => null);
	return json({ admin: rightsFor(access?.plan).has('admin') });
}
