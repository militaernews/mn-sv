import { redirect } from '@sveltejs/kit';
import { loginError, safeNext } from '#lib/server/authFlow.js';
import { accessForAdmin, setAccess } from '#lib/server/access.js';
import { createSession, verifyTelegramLogin } from '#lib/server/auth.js';
import { issueRoleAccess } from '#lib/server/identity.js';
import { track } from '#lib/server/telemetry.js';

export const prerender = false;

export async function GET({ url, cookies, request }) {
	const next = safeNext(cookies.get('mn-next'));
	cookies.delete('mn-next', { path: '/' });
	const user = verifyTelegramLogin(url.searchParams);
	if (!user) loginError('telegram', next);
	createSession(cookies, user);
	try {
		await issueRoleAccess(cookies, user);
	} catch (err) {
		console.error('[role] login lookup failed:', err);
	}
	// Env-configured admins are independent of the data API and must never be
	// skipped because a role lookup failed.
	const admin = accessForAdmin(Number(user.sub));
	if (admin) setAccess(cookies, admin);
	await track(request, cookies, 'login', 'telegram');
	redirect(302, next);
}
