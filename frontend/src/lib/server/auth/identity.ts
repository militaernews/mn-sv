/** Keep a signed-in identity's access pass in step with its stored role.
 *
 * Google sessions are keyed by email, Telegram sessions by user id; both go
 * through the same path. The rules:
 *
 * - A stored (or fallback) admin/editor role is written into the pass and
 *   re-checked once the pass's `chk` is older than `ROLE_RECHECK_MS`, so a
 *   revoked role ends within that window plus the role cache's TTL.
 * - A data-API outage never logs anyone out or drops a right: without a
 *   definite answer the pass stays as it is.
 * - A role grant remembers the paid pass it replaced and restores it when the
 *   role is revoked, so revoking an editor never takes away a bought Max plan. */
import type { Cookies } from '@sveltejs/kit';
import { clearAccess, readAccess, setAccess, uidForSubject, type Access } from './access.js';
import type { AuthUser } from './auth.js';
import { getRole, roleSubject, type IdentityRole } from '../data/dataApi.js';
import { backendConfigured } from '../core/backend.js';
import { fallbackRole } from './identityGrants.js';
import { hasRole } from '#lib/rights.js';
import { logError } from '#lib/server/core/errorLog.js';

const THIRTY_DAYS = 30 * 86_400_000;
/** How long a role-backed pass is trusted before the role store is asked again. */
export const ROLE_RECHECK_MS = 5 * 60_000;

/** Whether a pass's plan came from the role store. Passes issued before `src`
 * existed only carried `admin` from there; editor passes also come from invites. */
export function isRoleBacked(access: Access): boolean {
	return access.src === 'role' || (access.src === undefined && access.plan === 'admin');
}

/** A role-backed pass that was confirmed recently enough to skip the lookup. */
export function isFresh(access: Access | null, now = Date.now()): boolean {
	return Boolean(
		access && access.src === 'role' && access.chk && now - access.chk < ROLE_RECHECK_MS
	);
}

/** The pass a viewer should hold, given what the role store said.
 *
 * `role` is the stored role (or a fallback grant), `known` whether the store gave
 * a definite answer. Returns the same object when nothing changes. Pure. */
export function reconcilePass(
	access: Access | null,
	role: IdentityRole | null,
	known: boolean,
	subject: string,
	now = Date.now()
): Access | null {
	const roleBacked = access ? isRoleBacked(access) : false;

	if (!role) {
		// No answer, or nothing granted and nothing role-backed: keep what we have.
		if (!known || !access || !roleBacked) return access;
		// Revoked: fall back to the pass the grant replaced, if it is still valid.
		const base = access.base;
		return base && base.exp > now ? { uid: access.uid, plan: base.plan, exp: base.exp } : null;
	}

	if (access && roleBacked) {
		// Without a definite answer only upgrade (from a fallback grant), never downgrade.
		if (!known && hasRole(access.plan, role)) return access;
		return { ...access, plan: role, src: 'role', chk: now, exp: now + THIRTY_DAYS };
	}

	// A higher pass from elsewhere (an editor invite) is kept as it is.
	if (access && hasRole(access.plan, role)) return access;

	// Keep the pass's uid so usage and referrals stay with the same account.
	return {
		uid: access?.uid ?? uidForSubject(subject),
		plan: role,
		exp: now + THIRTY_DAYS,
		src: 'role',
		chk: now,
		...(access ? { base: { plan: access.plan, exp: access.exp } } : {})
	};
}

/** Look up the identity's role and update the pass cookie when it changes. */
export async function issueRoleAccess(
	cookies: Cookies,
	session: Pick<AuthUser, 'provider' | 'sub' | 'email'>,
	now = Date.now()
): Promise<Access | null> {
	const access = readAccess(cookies);
	if (isFresh(access, now)) return access;

	const subject = roleSubject(session);
	let stored: IdentityRole | null = null;
	let known = backendConfigured();
	if (known) {
		try {
			stored = await getRole(subject);
		} catch (err) {
			known = false;
			logError('[role] data API unavailable; keeping the current pass', err);
		}
	}
	const next = reconcilePass(access, stored ?? fallbackRole(subject), known, subject, now);
	if (next !== access) {
		if (next) setAccess(cookies, next);
		else clearAccess(cookies);
	}
	return next;
}
