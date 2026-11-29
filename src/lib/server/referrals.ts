/** Referrals stored in the shared Postgres database (with a memory fallback). */
import { getReferrals, putReferral } from './dataApi.js';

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
