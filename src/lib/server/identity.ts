/** Resolve a signed-in identity's stored role and issue the matching access pass.
 * Google sessions are keyed by email, Telegram sessions by user id; both providers
 * go through the same path. */
import { readAccess, setAccess, uidForSubject, type Access } from './access.js';
import type { AuthUser } from './auth.js';
import { getRole, roleSubject } from './dataApi.js';
import { hasRole } from './roles.js';

const THIRTY_DAYS = 30 * 86_400_000;

export async function issueRoleAccess(
	cookies: import('@sveltejs/kit').Cookies,
	session: Pick<AuthUser, 'provider' | 'sub' | 'email'>
): Promise<Access | null> {
	const subject = roleSubject(session);
	const role = await getRole(subject);
	const access = readAccess(cookies);
	if (role && !hasRole(access?.plan, role)) {
		const granted: Access = {
			uid: uidForSubject(subject),
			plan: role,
			exp: Date.now() + THIRTY_DAYS
		};
		setAccess(cookies, granted);
		return granted;
	}
	if (
		!role &&
		access &&
		access.uid === uidForSubject(subject) &&
		['admin', 'editor'].includes(access.plan)
	) {
		// The grant was removed; don't keep the derived pass alive.
		cookies.delete('mn-access', { path: '/' });
	}
	return access;
}
