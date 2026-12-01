import { redirect } from '@sveltejs/kit';
import { loginError, safeNext } from '#lib/server/auth/authFlow.js';
import { createSession, verifyGoogleState } from '#lib/server/auth/auth.js';
import { issueRoleAccess } from '#lib/server/auth/identity.js';
import { loginDetail, track } from '#lib/server/telemetry/telemetry.js';
import { log, logError } from '#lib/server/core/errorLog.js';

export const prerender = false;

export async function GET({ url, cookies, request }) {
	const next = safeNext(cookies.get('mn-next'));
	cookies.delete('mn-next', { path: '/' });
	if (!verifyGoogleState(cookies, url.searchParams.get('state'))) loginError('state', next);

	const code = url.searchParams.get('code');
	const clientId = process.env.GOOGLE_CLIENT_ID;
	const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
	const redirectUri = process.env.GOOGLE_REDIRECT_URI;
	if (!code || !clientId || !clientSecret || !redirectUri) loginError('google-config', next);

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
			else log('warn', 'auth', `Google userinfo failed: ${info.status}`);
		} else {
			log('warn', 'auth', `Google token exchange failed: ${response.status}`);
		}
	} catch (error) {
		logError('[auth] Google token exchange error', error);
	}

	if (!profile?.sub) loginError('google', next);
	const session = {
		sub: String(profile.sub),
		name: profile.name || profile.email || 'Google user',
		provider: 'google' as const,
		email: profile.email
	};
	createSession(cookies, session);
	try {
		await issueRoleAccess(cookies, session);
	} catch (err) {
		logError('[role] login lookup failed', err);
	}
	await track(request, cookies, 'login', 'google', loginDetail(session));
	redirect(302, next);
}
