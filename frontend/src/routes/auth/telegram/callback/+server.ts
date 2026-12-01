import { redirect } from '@sveltejs/kit';
import { loginError, safeNext } from '#lib/server/auth/authFlow.js';
import { createSession, verifyTelegramLogin } from '#lib/server/auth/auth.js';
import { issueRoleAccess } from '#lib/server/auth/identity.js';
import { loginDetail, track } from '#lib/server/telemetry/telemetry.js';
import { logError } from '#lib/server/core/errorLog.js';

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
		logError('[role] login lookup failed', err);
	}
	await track(request, cookies, 'login', 'telegram', loginDetail(user));
	redirect(302, next);
}
