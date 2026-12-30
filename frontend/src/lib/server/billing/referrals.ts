/** Referrals stored in the shared Postgres database. */
import type { Cookies } from '@sveltejs/kit';
import { accountUid, readAccess } from '../auth/access.js';
import { readSession } from '../auth/auth.js';
import { getReferrals, putReferral } from '../data/dataApi.js';

/**
 * Stable numeric id for invitations. Paid users keep their pass uid; other
 * signed-in users get the same account uid used for passes and usage.
 */
export function referralId(cookies: Cookies): number | null {
	const access = readAccess(cookies);
	if (access?.uid) return access.uid;
	const session = readSession(cookies);
	return session ? accountUid(session) : null;
}

export async function recordInvite(referrer: number, visitor: number): Promise<void> {
	if (!referrer || referrer === visitor) return;
	await putReferral(referrer, visitor);
}

export async function referralStats(referrer: number) {
	const rows = await getReferrals(referrer);
	return {
		invited: rows.length,
		converted: rows.filter((row) => row.converted).length
	};
}
