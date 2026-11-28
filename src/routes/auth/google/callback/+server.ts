import { redirect } from '@sveltejs/kit';
import { createSession, verifyGoogleState } from '#lib/server/auth.js';

export const prerender = false;

export async function GET({ url, cookies }) {
	const next = cookies.get('mn-next') || '/';
	cookies.delete('mn-next', { path: '/' });
	if (!verifyGoogleState(cookies, url.searchParams.get('state')))
		redirect(302, '/login?error=state');

	const code = url.searchParams.get('code');
	const clientId = process.env.GOOGLE_CLIENT_ID;
	const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
	const redirectUri = process.env.GOOGLE_REDIRECT_URI;
	if (!code || !clientId || !clientSecret || !redirectUri)
		redirect(302, '/login?error=google-config');

	let profile: { sub?: string; name?: string; email?: string } | null = null;
	try {
		const response = await fetch('https://oauth2.googleapis.com/token', {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				code,
				client_id: clientId,
				client_secret: clientSecret,
				redirect_uri: redirectUri,
				grant_type: 'authorization_code'
			})
		});
		if (response.ok) {
			const tokens = await response.json();
			const info = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
				headers: { authorization: `Bearer ${tokens.access_token}` }
			});
			if (info.ok) profile = await info.json();
		}
	} catch {
		// Reported below as a failed login; never leak the token exchange error.
	}

	if (!profile?.sub) redirect(302, '/login?error=google');
	createSession(cookies, {
		sub: String(profile.sub),
		name: profile.name || profile.email || 'Google user',
		provider: 'google'
	});
	redirect(302, next);
}
