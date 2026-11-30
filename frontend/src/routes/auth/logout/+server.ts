import { redirect } from '@sveltejs/kit';
import { clearSession } from '#lib/server/auth.js';

export const prerender = false;

export function GET({ cookies }) {
	clearSession(cookies);
	cookies.delete('session', { path: '/' });
	redirect(302, '/');
}
