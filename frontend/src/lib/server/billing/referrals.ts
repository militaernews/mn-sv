/** Referrals stored in the shared Postgres database (with a memory fallback). */
import { createHash } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { readSession } from '../auth/auth.js';
import { readAccess } from '../auth/access.js';
import { getReferrals, putReferral } from '../data/dataApi.js';

/**
 * Stable numeric id for invitations. Paid users keep their Telegram uid so
 * that invite and conversion use the same identity; other signed-in users get
 * an id derived from their session.
 */
export function referralId(cookies: Cookies): number | null {
	const access = readAccess(cookies);
	if (access?.uid) return access.uid;
	const session = readSession(cookies);
	if (!session) return null;
	if (session.provider === 'telegram' && /^\d+$/.test(session.sub)) return Number(session.sub);
	return Number.parseInt(
		createHash('sha256').update(`${session.provider}:${session.sub}`).digest('hex').slice(0, 8),
		16
	);
}

export async function recordInvite(referrer: number, visitor: number): Promise<void> {
	if (!referrer || referrer === visitor) return;
	await putReferral({ referrer, invited: visitor, converted: false });
}

export async function recordConversion(referrer: number, buyer: number): Promise<void> {
	if (!referrer || referrer === buyer) return;
	await putReferral({ referrer, invited: buyer, converted: true });
}

export async function referralStats(referrer: number) {
	const rows = await getReferrals(referrer);
	return {
		invited: rows.length,
		converted: rows.filter((row) => row.converted).length
	};
}
