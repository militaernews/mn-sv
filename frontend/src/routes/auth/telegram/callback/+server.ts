import { redirect } from '@sveltejs/kit';
import { loginError, safeNext } from '#lib/server/auth/authFlow.js';
import { createSession, verifyTelegramLogin } from '#lib/server/auth/auth.js';
import { issueRoleAccess } from '#lib/server/auth/identity.js';
import { rememberProfile } from '#lib/server/auth/profile.js';
import { loginDetail, track } from '#lib/server/telemetry/telemetry.js';
import { logError } from '#lib/server/core/errorLog.js';

export const prerender = false;

export async function GET({ url, cookies, request }) {
	const next = safeNext(cookies.get('mn-next'));
	cookies.delete('mn-next', { path: '/' });
	const user = verifyTelegramLogin(url.searchParams);
	if (!user) {
		// Log which check failed (never the values): the ref alone cannot say
		// whether the hash was wrong, missing or signed by another bot.
		const params = url.searchParams;
		logError('Telegram login could not be verified', new Error('hash or id check failed'), {
			status: 401,
			detail: {
				hasHash: params.has('hash'),
				hasId: params.has('id'),
				keys: [...new Set(params.keys())].sort(),
				botTokenConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN)
			}
		});
		loginError('telegram', next);
	}
	createSession(cookies, user);
	try {
		await issueRoleAccess(cookies, user);
	} catch (err) {
		logError('[role] login lookup failed', err);
	}
	await rememberProfile(cookies, user);
	await track(request, cookies, 'login', 'telegram', loginDetail(user));
	redirect(302, next);
}
