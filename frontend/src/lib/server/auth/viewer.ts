/** The request-scoped viewer: who is asking and what they may do.
 *
 * `hooks.server.ts` resolves it once per request into `locals.viewer`; pages and
 * endpoints read it from there and guard with `requireRight`/`requireSignedIn`. */
import { error, type Cookies } from '@sveltejs/kit';
import { ANONYMOUS, RIGHT_NAMES, rightsFor, type Right, type Viewer } from '#lib/rights.js';
import { accountUid, clearAccess, readAccessCookie, type Access } from './access.js';
import { clearSession, readSessionCookie, renewSession, type AuthUser } from './auth.js';
import { issueRoleAccess } from './identity.js';
import { logError } from '#lib/server/core/errorLog.js';

export type { Right, Viewer } from '#lib/rights.js';

/** Build a viewer from a verified session and pass. Pure. */
export function viewerFrom(session: AuthUser | null, access: Access | null): Viewer {
	if (!session) return ANONYMOUS;
	const role = access?.plan ?? 'free';
	return {
		signedIn: true,
		id: session.email?.trim().toLowerCase() || session.sub,
		sub: session.sub,
		provider: session.provider,
		name: session.name,
		email: session.email ?? null,
		username: session.username ?? null,
		picture: session.picture ?? null,
		uid: access?.uid ?? accountUid(session),
		role,
		rights: rightsFor(role),
		pass: access && { uid: access.uid, plan: access.plan, exp: access.exp },
		sessionExpires: session.exp
	};
}

/** Read both cookies, clear stale ones, re-check the role and return the viewer.
 * Never throws: a failing role lookup keeps the last known pass. */
export async function resolveViewer(cookies: Cookies): Promise<Viewer> {
	const { user: session, stale: staleSession } = readSessionCookie(cookies);
	if (staleSession) clearSession(cookies);
	let { access, stale: stalePass } = readAccessCookie(cookies);

	// One login for the whole site: a pass never authenticates on its own.
	if (!session) {
		if (access || stalePass) clearAccess(cookies);
		return ANONYMOUS;
	}
	if (stalePass) clearAccess(cookies);
	// Sliding expiry: an active visitor stays signed in on the web, however
	// they signed in, without keeping an abandoned session alive forever.
	renewSession(cookies, session);

	try {
		access = await issueRoleAccess(cookies, session);
	} catch (err) {
		logError('[role] lookup failed; keeping the existing pass', err);
	}
	return viewerFrom(session, access);
}

type WithViewer = { locals: Pick<App.Locals, 'viewer'> } | Pick<App.Locals, 'viewer'>;

function viewerOf(source: WithViewer): Viewer {
	const locals = 'locals' in source ? source.locals : source;
	return locals.viewer ?? ANONYMOUS;
}

/** Throw 401 unless signed in; returns the viewer for convenience. */
export function requireSignedIn(source: WithViewer): Viewer {
	const viewer = viewerOf(source);
	if (!viewer.signedIn) error(401, 'Sign in required');
	return viewer;
}

/** Throw 401 for anonymous visitors and 403 for viewers without `right`. */
export function requireRight(source: WithViewer, right: Right): Viewer {
	const viewer = requireSignedIn(source);
	if (!viewer.rights.has(right)) error(403, `Missing right: ${right}`);
	return viewer;
}

/** Whether the request's viewer holds `right`. */
export function hasRight(source: WithViewer, right: Right): boolean {
	return viewerOf(source).rights.has(right);
}

/** The viewer as the browser needs it: identity, role, named rights and pass
 * expiry. Shared by `/api/me` and the root layout data, so the header can
 * render the right button in its first paint. */
export function viewerPayload(viewer: Viewer): {
	user: {
		sub: string;
		name: string;
		provider: 'google' | 'telegram';
		picture: string | null;
	} | null;
	role: Viewer['role'];
	rights: Right[];
	expires: number | null;
} {
	return {
		user: viewer.signedIn
			? {
					sub: viewer.sub ?? '',
					name: viewer.name ?? '',
					provider: viewer.provider!,
					picture: viewer.picture ?? null
				}
			: null,
		role: viewer.role,
		rights: RIGHT_NAMES.filter((right) => viewer.rights.has(right)),
		expires: viewer.pass?.exp ?? null
	};
}
