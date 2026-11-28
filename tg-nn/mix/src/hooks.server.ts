// src/hooks.server.ts
import { validateSessionToken } from '$lib/server/auth';

import { TokenBucket } from '$lib/server/rate-limit';
import { sequence } from '@sveltejs/kit/hooks';

import { error, redirect, type Handle } from '@sveltejs/kit';
import { isAdminUid, verifyAccess } from '$lib/server/access';

const bucket = new TokenBucket<string>(100, 1);

const rateLimitHandle: Handle = async ({ event, resolve }) => {
	// Note: Assumes X-Forwarded-For will always be defined.
	const clientIP = event.request.headers.get('X-Forwarded-For');
	if (clientIP === null) {
		return resolve(event);
	}
	let cost: number;
	if (event.request.method === 'GET' || event.request.method === 'OPTIONS') {
		cost = 1;
	} else {
		cost = 3;
	}
	if (!bucket.consume(clientIP, cost)) {
		throw error(429, 'Too many requests');
	}
	return resolve(event);
};

const authHandle: Handle = async ({ event, resolve }) => {
	console.log('🔍 Session - Checking session');
	const sessionToken = event.cookies.get('session');

	if (!sessionToken) {
		event.locals.user = null;
		event.locals.session = null;
		return resolve(event);
	}

	const result = await validateSessionToken(sessionToken);

	if (!result) {
		event.locals.user = null;
		event.locals.session = null;
		event.cookies.delete('session', { path: '/' });
		return resolve(event);
	}

	event.locals.user = result.user;
	event.locals.session = result.session;

	return resolve(event);
};


const gateHandle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	const open = ['/auth/', '/about', '/privacy-policy', '/terms-of-service', '/contact'];
	if (open.some((base) => path.startsWith(base))) return resolve(event);
	const access = verifyAccess(event.cookies.get('mn-access'));
	if (access && access.plan !== 'free') return resolve(event);
	if (isAdminUid(event.locals.user?.telegramId)) return resolve(event);
	redirect(302, '/auth/login');
};

export const handle = sequence(rateLimitHandle, authHandle, gateHandle);
