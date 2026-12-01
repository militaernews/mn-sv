import { randomUUID } from 'node:crypto';
import { error, redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { ACCESS_COOKIE, readAccess } from '#lib/server/auth/access.js';
import { readSession } from '#lib/server/auth/auth.js';
import { issueRoleAccess } from '#lib/server/auth/identity.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import { logError, withRequestId } from '#lib/server/core/errorLog.js';

const PROTECTED = ['/geo', '/viz', '/chart', '/newsmix', '/socmed', '/fwd'];
const APPS = ['/geo', '/viz', '/chart', '/newsmix', '/socmed', '/fwd'];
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

	// Google and Telegram are equal identity providers: both resolve their
	// granted role from the same store and get a matching signed access pass.
	// Google sessions without an email use their Google sub as the subject, so
	// a signed-in admin is never bounced back to the login page.
	// One login for the whole site. The signed pass is only a cache of the role
	// resolved from this session; without a session it is deleted so no app can
	// authenticate from a stale pass on its own.
	let siteAccess = readAccess(event.cookies);
	if (siteSession) {
		try {
			siteAccess = (await issueRoleAccess(event.cookies, siteSession)) ?? readAccess(event.cookies);
		} catch (err) {
			logError('[role] lookup failed; keeping the existing pass', err);
			siteAccess = readAccess(event.cookies);
		}
	} else if (event.cookies.get(ACCESS_COOKIE)) {
		event.cookies.delete(ACCESS_COOKIE, { path: '/' });
		siteAccess = null;
	}

	const anonymous = !siteSession;
	const isNewsmix = path === '/newsmix' || path.startsWith('/newsmix/');
	if (isNewsmix) {
		// Newsmix has no login of its own: present the shared site identity in
		// the shape its existing load/action functions already expect.
		const userId = siteSession?.email?.trim().toLowerCase() || siteSession?.sub || '';
		event.locals.user = siteSession
			? {
					id: userId,
					email: siteSession.email ?? null,
					username: siteSession.name,
					picture: null,
					isAdmin: siteAccess?.plan === 'admin'
				}
			: null;
		event.locals.session = siteSession
			? { id: userId, userId, expiresAt: new Date(siteSession.exp) }
			: null;
		const publicRoute = NEWSMIX_PUBLIC.some((base) => path === base || path.startsWith(`${base}/`));
		if (!publicRoute && !siteAccess) {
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
		if (!siteAccess) {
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

	const response = await withRequestId(requestId, () => resolve(event));
	response.headers.set('x-request-id', requestId);
	// Count real page opens only: client navigations and hover preloads fetch
	// `__data.json`, and the response never waits for telemetry.
	if (
		response.status < 400 &&
		!event.isDataRequest &&
		APPS.some((base) => path === base || path.startsWith(`${base}/`))
	) {
		void track(event.request, event.cookies, 'app_open', path).catch(() => {});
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

	logError('request failed', error ?? new Error(expected?.message ?? 'unknown error'), {
		requestId,
		status,
		detail: {
			kind: kind ?? 'unknown',
			method: event.request.method,
			route,
			path: event.url.pathname,
			session,
			plan,
			admin,
			userAgent: (event.request.headers.get('user-agent') ?? '').slice(0, 120)
		}
	});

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
