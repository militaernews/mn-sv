import { randomUUID } from 'node:crypto';
import { error, redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { readAccess } from '#lib/server/access.js';
import { readSession } from '#lib/server/auth.js';
import { issueRoleAccess } from '#lib/server/identity.js';
import { createSession, generateSessionToken, validateSessionToken } from '#mix/server/auth.js';
import { mixUserForSession } from '#lib/server/sharedAuth.js';
import { track } from '#lib/server/telemetry.js';

const PROTECTED = ['/geo', '/viz', '/chart', '/newsmix'];
const APPS = ['/geo', '/viz', '/chart', '/newsmix'];
// Newsmix keeps its own login and legal pages reachable without a paid pass.
const NEWSMIX_PUBLIC = [
	'/newsmix/api/avatar',
	'/newsmix/privacy-policy',
	'/newsmix/stats',
	'/newsmix/terms-of-service',
	'/newsmix/contact'
];
const REQUEST_ID = /^[a-z0-9-]{1,64}$/i;

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;

	// Reuse a caller-supplied id when it is well-formed, so logs and traces line up.
	const supplied = event.request.headers.get('x-request-id') ?? '';
	const requestId = REQUEST_ID.test(supplied) ? supplied.slice(0, 16) : randomUUID().slice(0, 12);
	event.locals.requestId = requestId;

	// A signed-in free user sees the app gate; only anonymous visitors go to /login.
	const siteSession = readSession(event.cookies);

	// Sessions minted before email-based roles cannot be mapped to a grant.
	// Send them through login once so the fresh session carries the email.
	const needsRelogin = Boolean(siteSession?.provider === 'google' && !siteSession.email);
	if (needsRelogin) {
		event.cookies.delete('mn-session', { path: '/' });
		event.cookies.delete('mn-access', { path: '/' });
		if (
			path === '/profile' ||
			path === '/admin' ||
			APPS.some((base) => path === base || path.startsWith(`${base}/`))
		) {
			redirect(302, `/login?next=${encodeURIComponent(path)}`);
		}
	}

	// Google and Telegram are equal identity providers: both resolve their
	// granted role from the same store and get a matching signed access pass.
	if (siteSession && !needsRelogin) {
		try {
			await issueRoleAccess(event.cookies, siteSession);
		} catch (err) {
			console.error('[role] lookup failed; keeping the existing pass', err);
		}
	}

	const anonymous = !siteSession;
	const isNewsmix = path === '/newsmix' || path.startsWith('/newsmix/');
	if (isNewsmix) {
		// Newsmix reuses the shared site login: bridge it into its own user and
		// session rows only when there is no valid Newsmix session yet.
		const token = event.cookies.get('session');
		let result = token ? await validateSessionToken(token).catch(() => null) : null;
		if (!result && siteSession && !needsRelogin) {
			try {
				const user = await mixUserForSession(siteSession);
				if (user) {
					const sessionToken = generateSessionToken();
					const created = await createSession(sessionToken, user.id);
					event.cookies.set('session', sessionToken, {
						path: '/',
						httpOnly: true,
						sameSite: 'lax',
						expires: created.expiresAt
					});
					result = { user, session: created };
				}
			} catch (err) {
				console.error('[newsmix] shared login bridge failed:', err);
			}
		}
		if (!result && token) event.cookies.delete('session', { path: '/' });
		event.locals.user = result?.user ?? null;
		event.locals.session = result?.session ?? null;
		const publicRoute = NEWSMIX_PUBLIC.some((base) => path === base || path.startsWith(`${base}/`));
		if (!publicRoute && !readAccess(event.cookies)) {
			if (path.includes('/api/')) error(403, 'A paid pass is required');
			if (anonymous) redirect(302, `/login?next=${encodeURIComponent(path)}`);
			event.cookies.set('mn-next', path, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				maxAge: 600
			});
			redirect(302, `/pricing?next=${encodeURIComponent(path)}`);
		}
	} else if (
		!path.includes('/api/') &&
		PROTECTED.some((base) => path === base || path.startsWith(`${base}/`))
	) {
		if (!readAccess(event.cookies)) {
			if (anonymous) redirect(302, `/login?next=${encodeURIComponent(path)}`);
			event.cookies.set('mn-next', path, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				maxAge: 600
			});
			redirect(302, `/pricing?next=${encodeURIComponent(path)}`);
		}
	}

	const response = await resolve(event);
	response.headers.set('x-request-id', requestId);
	if (response.status < 400 && APPS.some((base) => path === base || path.startsWith(`${base}/`))) {
		await track(event.request, event.cookies, 'app_open', path);
	}
	return response;
};

/** Log every error with a request id and the acting session/plan for tracing. */
export const handleError: HandleServerError = ({ error, event, kind }) => {
	const requestId = event.locals.requestId ?? randomUUID();
	const err = kind === 'unknown' && error instanceof Error ? error : undefined;
	const expected = error as { status?: number; message?: string } | null;
	const status = expected?.status ?? 500;
	const route = event.route?.id ?? event.url.pathname;

	// Session data is read defensively: handleError must never throw.
	let session: { provider: string; name: string; uid: string | null } | null = null;
	let plan = 'free';
	let admin = false;
	try {
		const auth = readSession(event.cookies);
		const access = readAccess(event.cookies);
		if (auth) session = { provider: auth.provider, name: auth.name, uid: auth.sub };
		plan = access?.plan ?? 'free';
		admin = plan === 'admin';
	} catch {
		// Ignore malformed cookies while logging.
	}

	const context = {
		requestId,
		kind: kind ?? 'unknown',
		status,
		method: event.request.method,
		route,
		path: event.url.pathname,
		session,
		plan,
		admin,
		userAgent: (event.request.headers.get('user-agent') ?? '').slice(0, 120)
	};
	console.error(`[ERROR ${requestId}] ${status} ${expected?.message ?? String(error)}`, context);
	if (err?.stack) console.error(`[STACK ${requestId}]`, err.stack);
	if (err?.cause) console.error(`[CAUSE ${requestId}]`, err.cause);

	if (kind === 'unknown') {
		return {
			message: `Something went wrong (ref ${requestId}).`,
			requestId,
			isAdmin: admin,
			session: session && { provider: session.provider, name: session.name },
			plan,
			...(admin && err?.stack ? { stack: err.stack } : {})
		};
	}
	return {
		requestId,
		isAdmin: admin,
		session: session && { provider: session.provider, name: session.name },
		plan
	};
};
