import { randomUUID } from 'node:crypto';
import { error, redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { dev } from '$app/env';
import { readAccess } from '#lib/server/auth/access.js';
import { readSession } from '#lib/server/auth/auth.js';
import { denialFor, routePath, ruleFor } from '#lib/server/auth/routes.js';
import { resolveViewer } from '#lib/server/auth/viewer.js';
import { rightsFor, type Viewer } from '#lib/rights.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import { logError, withRequestId } from '#lib/server/core/errorLog.js';

/** App opens are counted for telemetry. */
const APPS = ['/geo', '/viz', '/chart', '/newsmix', '/socmed'];
const REQUEST_ID = /^[a-z0-9-]{1,64}$/i;

/** Old Newsmix pages whose content now lives on the shared site; links to them still work. */
const MOVED: Record<string, string> = {
	'/converters': '/socmed/converters',
	'/newsmix/about': '/about',
	'/newsmix/privacy-policy': '/legal/privacy',
	'/newsmix/terms-of-service': '/legal/terms'
};

/**
 * A fake signed-in viewer for local testing, enabled with MN_DEV_AUTH=<role>
 * (e.g. admin, editor, pro). Only ever active in `vite dev`: `dev` is false in
 * every production build, so the switch cannot open a deployed site.
 */
function devViewer(role: string): Viewer {
	return {
		signedIn: true,
		id: `dev-${role}`,
		sub: '4242',
		provider: 'telegram',
		name: `Dev ${role}`,
		email: null,
		username: 'dev',
		uid: 4242,
		role: role as Viewer['role'],
		rights: rightsFor(role),
		pass: { uid: 4242, plan: role as Viewer['role'], exp: Date.now() + 86_400_000 },
		sessionExpires: Date.now() + 86_400_000
	};
}

export const handle: Handle = async ({ event, resolve }) => {
	// Match rules against the path the router resolves: SvelteKit decodes
	// percent-escapes before routing, so `/%67eo` must count as `/geo`. A path
	// that cannot be decoded matches no route either.
	const path = routePath(event.url.pathname) ?? event.url.pathname;
	const moved = MOVED[path.replace(/\/$/, '')];
	if (moved) redirect(308, moved);

	// Reuse a caller-supplied id when it is well-formed, so logs and traces line up.
	const supplied = event.request.headers.get('x-request-id') ?? '';
	const requestId = REQUEST_ID.test(supplied) ? supplied.slice(0, 16) : randomUUID().slice(0, 12);
	event.locals.requestId = requestId;

	// One viewer per request: session, pass, role and rights, resolved once.
	// In local development MN_DEV_AUTH=<role> fakes a signed-in viewer instead.
	const mockRole = dev ? (process.env.MN_DEV_AUTH ?? '').trim() : '';
	const viewer = mockRole ? devViewer(mockRole) : await resolveViewer(event.cookies);
	event.locals.viewer = viewer;

	// Newsmix has no login of its own: present the shared identity in the shape
	// its load and action functions expect.
	event.locals.user = viewer.signedIn
		? {
				id: viewer.id!,
				email: viewer.email,
				username: viewer.name,
				picture: null,
				isAdmin: viewer.rights.has('moderate')
			}
		: null;
	event.locals.session = viewer.signedIn
		? { id: viewer.id!, userId: viewer.id!, expiresAt: new Date(viewer.sessionExpires ?? 0) }
		: null;

	const rule = ruleFor(path);
	if (rule?.right && !viewer.rights.has(rule.right)) {
		// Keep the query too: suggestions carry channelId/channelName in the address.
		const address = `${path}${event.url.search}`;
		const denial = denialFor(address, rule.right, viewer.signedIn);
		if (denial.kind === 'status') error(denial.status, denial.message);
		if (denial.kind === 'pricing') {
			// Login flows read this to return to the app after a purchase.
			event.cookies.set('mn-next', address, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				maxAge: 600
			});
		}
		redirect(302, denial.location);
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
	// Expected failures (`error(401, …)` and friends) carry a status and a `body`
	// instead of being an Error; they are answers, not faults.
	const expected = error as {
		status?: number;
		message?: string;
		body?: { message?: string };
	} | null;
	const status = expected?.status ?? 500;
	const expectedMessage = expected?.body?.message ?? expected?.message;
	const route = event.route?.id ?? event.url.pathname;

	// Prefer the resolved viewer; fall back to the cookies, read defensively:
	// handleError must never throw.
	let session: { provider: string; name: string; uid: string | null } | null = null;
	let plan = 'free';
	let admin = false;
	try {
		const viewer = event.locals.viewer;
		if (viewer) {
			if (viewer.signedIn)
				session = { provider: viewer.provider!, name: viewer.name ?? '', uid: viewer.sub };
			plan = viewer.role;
			admin = viewer.rights.has('admin');
		} else {
			const auth = readSession(event.cookies);
			if (auth) {
				session = { provider: auth.provider, name: auth.name, uid: auth.sub };
				plan = readAccess(event.cookies)?.plan ?? 'free';
				admin = plan === 'admin';
			}
		}
	} catch {
		// Ignore malformed cookies while logging.
	}

	const cause = error instanceof Error ? error : new Error(expectedMessage ?? 'unknown error');
	// Only faults are logged; 4xx answers (signed out, not found, …) are expected.
	if (status >= 500)
		logError('request failed', cause, {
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
	// Faults are also counted in the admin telemetry, so the error rate is visible there.
	if (status >= 500) {
		void track(event.request, event.cookies, 'error', route, { status }).catch(() => {});
	}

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
