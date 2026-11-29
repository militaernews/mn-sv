import { redirect } from '@sveltejs/kit';
import { loginError, safeNext } from '#lib/server/authFlow.js';
import { createSession, verifyTelegramLogin } from '#lib/server/auth.js';

export const prerender = false;

export function GET({ url, cookies }) {
	const next = safeNext(cookies.get('mn-next'));
	cookies.delete('mn-next', { path: '/' });
	const user = verifyTelegramLogin(url.searchParams);
	if (!user) loginError('telegram', next);
	createSession(cookies, user);
	redirect(302, next);
}
