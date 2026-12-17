import { externalRedirect, loginError, safeNext } from '#lib/server/auth/authFlow.js';
import { googleConfigured, startGoogleLogin } from '#lib/server/auth/auth.js';

export const prerender = false;

export function GET({ url, cookies }) {
	if (!googleConfigured()) loginError('google-config', safeNext(url.searchParams.get('next')));
	const next = safeNext(url.searchParams.get('next'));
	cookies.set('mn-next', next, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: 600
	});
	externalRedirect(startGoogleLogin(cookies));
}
