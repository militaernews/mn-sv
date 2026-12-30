/** Keep a signed-in identity's access pass in step with its stored role.
 *
 * Google sessions are keyed by email, Telegram sessions by user id; both go
 * through the same path. Stored passes are kept under a single account uid
 * (`accountUid`), so gift and reward passes follow every signed-in account, not
 * only Telegram. The rules:
 *
 * - A stored (or fallback) admin/editor role is written into the pass and
 *   re-checked once the pass's `chk` is older than `ROLE_RECHECK_MS`, so a
 *   revoked role ends within that window plus the role cache's TTL.
 * - A data-API outage never logs anyone out or drops a right: without a
 *   definite answer the pass stays as it is.
 * - A role grant remembers the paid pass it replaced and restores it when the
 *   role is revoked, so revoking an editor never takes away a bought Max plan. */
import type { Cookies } from '@sveltejs/kit';
import { accountUid, clearAccess, readAccess, setAccess, type Access } from './access.js';
import type { AuthUser } from './auth.js';
import {
	getPass,
	getRole,
	roleSubject,
	type IdentityRole,
	type StoredPass
} from '../data/dataApi.js';
import { backendConfigured } from '../core/backend.js';
import { fallbackRole } from './identityGrants.js';
import { hasRole, isRole } from '#lib/rights.js';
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
	uid: number,
	now = Date.now()
): Access | null {
	const roleBacked = access ? isRoleBacked(access) : false;

	if (!role) {
		// No answer, or nothing granted and nothing role-backed: keep what we have.
		if (!known || !access || !roleBacked) return access;
		// Revoked: fall back to the pass the grant replaced, if it is still valid.
		const base = access.base;
		return base && base.exp > now ? { uid, plan: base.plan, exp: base.exp } : null;
	}

	if (access && roleBacked) {
		// Without a definite answer only upgrade (from a fallback grant), never downgrade.
		if (!known && hasRole(access.plan, role))
			return access.uid === uid ? access : { ...access, uid };
		return { ...access, uid, plan: role, src: 'role', chk: now, exp: now + THIRTY_DAYS };
	}

	// A higher pass from elsewhere (an editor invite) is kept as it is.
	if (access && hasRole(access.plan, role)) return access.uid === uid ? access : { ...access, uid };

	return {
		uid,
		plan: role,
		exp: now + THIRTY_DAYS,
		src: 'role',
		chk: now,
		...(access ? { base: { plan: access.plan, exp: access.exp } } : {})
	};
}

/** The account uid a stored pass belongs to, for every provider. */
export function passAccount(session: Pick<AuthUser, 'provider' | 'sub'>): number {
	return accountUid(session);
}

/** Merge the pass stored for the account into the cookie pass.
 *
 * A role still wins while it runs, but the stored paid pass becomes the base it
 * restores when revoked. Otherwise the later expiry wins, so a stored pass never
 * shortens a running one. Pure. */
export function mergeStoredPass(
	access: Access | null,
	stored: StoredPass | null,
	uid: number,
	now = Date.now()
): Access | null {
	if (!stored || stored.exp <= now) return access;
	const better = (than: { plan: string; exp: number } | undefined) =>
		!than ||
		stored.exp > than.exp ||
		(stored.exp === than.exp &&
			stored.plan !== than.plan &&
			isRole(than.plan) &&
			hasRole(stored.plan, than.plan));
	if (access?.src === 'role') {
		const base = better(access.base) ? { plan: stored.plan, exp: stored.exp } : access.base;
		if (base === access.base && access.uid === uid) return access;
		return base === access.base ? { ...access, uid } : { ...access, uid, base };
	}
	if (access && access.exp >= stored.exp) return access.uid === uid ? access : { ...access, uid };
	return { uid, plan: stored.plan, exp: stored.exp };
}

/** Look up the identity's role and stored pass and update the pass cookie when
 * either changes. */
export async function issueRoleAccess(
	cookies: Cookies,
	session: Pick<AuthUser, 'provider' | 'sub' | 'email'>,
	now = Date.now()
): Promise<Access | null> {
	const access = readAccess(cookies);
	const account = passAccount(session);
	if (isFresh(access, now) && access?.uid === account) return access;

	const subject = roleSubject(session);
	// Both lookups are independent: ask once, together.
	const [roleLookup, passLookup] = await Promise.allSettled([
		backendConfigured() ? getRole(subject) : Promise.resolve(null),
		getPass(account)
	]);
	let known = backendConfigured();
	let stored: IdentityRole | null = null;
	if (roleLookup.status === 'fulfilled') {
		stored = roleLookup.value;
	} else {
		known = false;
		logError('[role] data API unavailable; keeping the current pass', roleLookup.reason);
	}
	const rolePass = reconcilePass(access, stored ?? fallbackRole(subject), known, account, now);

	// A paid pass follows the account: the bot or site stores it after a payment,
	// gift or reward, so it arrives here even when this browser has no cookie pass.
	let next = rolePass;
	if (passLookup.status === 'fulfilled') {
		next = mergeStoredPass(rolePass, passLookup.value, account, now);
	} else {
		logError('[pass] data API unavailable; keeping the current pass', passLookup.reason);
	}

	if (next !== access) {
		if (next) setAccess(cookies, next);
		else clearAccess(cookies);
	}
	return next;
}
