import { error, json } from '@sveltejs/kit';
import { createSession, telegramUsername } from '#lib/server/auth/auth.js';
import { issueRoleAccess } from '#lib/server/auth/identity.js';
import { rightsFor } from '#lib/rights.js';
import { verifyTelegram } from '#lib/server/auth/tg.js';
import { loginDetail, track } from '#lib/server/telemetry/telemetry.js';

export const prerender = false;

/** Sign in from a Telegram Mini App with verified WebApp initData. */
export async function POST({ request, cookies }) {
	const body = (await request.json().catch(() => ({}))) as { initData?: string };
	const initData = String(body.initData ?? '');
	const uid = verifyTelegram(initData);
	if (uid === null) throw error(401, 'Invalid Telegram launch data');

	const params = new URLSearchParams(initData);
	let profile: { username?: string; first_name?: string } = {};
	try {
		profile = JSON.parse(params.get('user') ?? '{}');
	} catch {
		// Name is cosmetic; the verified id is what matters.
	}
	const username = telegramUsername(profile.username);
	const session = {
		sub: String(uid),
		name: profile.username || profile.first_name || `User ${uid}`,
		provider: 'telegram' as const,
		...(username ? { username } : {})
	};
	createSession(cookies, session);
	const access = await issueRoleAccess(cookies, {
		provider: 'telegram',
		sub: String(uid)
	}).catch(() => null);
	await track(request, cookies, 'login', 'webapp', loginDetail(session)).catch(() => {});
	return json({ ok: true, uid, admin: rightsFor(access?.plan).has('admin') });
}
