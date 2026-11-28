import { redirect } from '@sveltejs/kit';
import { createSession, verifyTelegramLogin } from '#lib/server/auth.js';

export const prerender = false;

export function GET({ url, cookies }) {
	const next = cookies.get('mn-next') || '/';
	cookies.delete('mn-next', { path: '/' });
	const user = verifyTelegramLogin(url.searchParams);
	if (!user) redirect(302, '/login?error=telegram');
	createSession(cookies, user);
	redirect(302, next);
}
