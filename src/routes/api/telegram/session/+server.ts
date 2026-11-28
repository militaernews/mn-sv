import { error, json } from '@sveltejs/kit';
import { verifyTelegram } from '#lib/server/tg.js';
import { accessForAdmin, setAccess } from '#lib/server/access.js';

export const prerender = false;

/** Called by the WebApp on launch: admins get unrestricted access inside Telegram. */
export async function POST({ request, cookies }) {
	const initData = (await request.json().catch(() => ({})))?.initData ?? '';
	const uid = verifyTelegram(String(initData));
	if (uid === null) throw error(401, 'Invalid Telegram launch data');
	const access = accessForAdmin(uid);
	if (!access) return json({ admin: false });
	setAccess(cookies, access);
	return json({ admin: true });
}
