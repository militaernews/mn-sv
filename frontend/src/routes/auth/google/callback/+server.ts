import { redirect } from '@sveltejs/kit';
import { loginError, safeNext } from '#lib/server/auth/authFlow.js';
import {
	createSession,
	googleIdentity,
	takeGoogleVerifier,
	verifyGoogleState
} from '#lib/server/auth/auth.js';
import { issueRoleAccess } from '#lib/server/auth/identity.js';
import { rememberProfile } from '#lib/server/auth/profile.js';
import { loginDetail, track } from '#lib/server/telemetry/telemetry.js';
import { log, logError } from '#lib/server/core/errorLog.js';

export const prerender = false;

export async function GET({ url, cookies, request }) {
	const next = safeNext(cookies.get('mn-next'));
	cookies.delete('mn-next', { path: '/' });
	const verifier = takeGoogleVerifier(cookies);
	if (!verifyGoogleState(cookies, url.searchParams.get('state')) || !verifier) {
		loginError('state', next);
	}

	const code = url.searchParams.get('code');
	const clientId = process.env.GOOGLE_CLIENT_ID;
	const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
	const redirectUri = process.env.GOOGLE_REDIRECT_URI;
	if (!code || !clientId || !clientSecret || !redirectUri) loginError('google-config', next);

	const tokenUrl = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
	const userinfoUrl =
		process.env.GOOGLE_USERINFO_URL || 'https://openidconnect.googleapis.com/v1/userinfo';
	let profile: Parameters<typeof googleIdentity>[0] = null;
	try {
		const response = await fetch(tokenUrl, {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				code,
				client_id: clientId,
				client_secret: clientSecret,
				redirect_uri: redirectUri,
				grant_type: 'authorization_code',
				code_verifier: verifier
			})
		});
		if (response.ok) {
			const tokens = await response.json();
			const info = await fetch(userinfoUrl, {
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

	const session = googleIdentity(profile);
	if (!session) loginError('google', next);
	createSession(cookies, session);
	try {
		await issueRoleAccess(cookies, session);
	} catch (err) {
		logError('[role] login lookup failed', err);
	}
	await rememberProfile(cookies, session);
	await track(request, cookies, 'login', 'google', loginDetail(session));
	redirect(302, next);
}
