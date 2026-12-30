import { redirect } from '@sveltejs/kit';
import { clearSession } from '#lib/server/auth/auth.js';

export const prerender = false;

export function GET({ cookies }) {
	clearSession(cookies);
	cookies.delete('session', { path: '/' });
	cookies.delete('mn-access', { path: '/' });
	cookies.delete('mn-app-open', { path: '/' });
	redirect(302, '/');
}
