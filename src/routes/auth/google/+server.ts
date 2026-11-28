import { redirect } from '@sveltejs/kit';
import { googleConfigured, startGoogleLogin } from '#lib/server/auth.js';

export const prerender = false;

export function GET({ cookies }) {
	if (!googleConfigured()) redirect(302, '/login?error=google-config');
	redirect(302, startGoogleLogin(cookies));
}
