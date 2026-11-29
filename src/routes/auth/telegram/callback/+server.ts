import { redirect } from '@sveltejs/kit';
import { loginError, safeNext } from '#lib/server/authFlow.js';
import { createSession, verifyTelegramLogin } from '#lib/server/auth.js';
import { track } from '#lib/server/telemetry.js';

export const prerender = false;

export async function GET({ url, cookies, request }) {
	const next = safeNext(cookies.get('mn-next'));
	cookies.delete('mn-next', { path: '/' });
	const user = verifyTelegramLogin(url.searchParams);
	if (!user) loginError('telegram', next);
	createSession(cookies, user);
	await track(request, cookies, 'login', 'telegram');
	redirect(302, next);
}
