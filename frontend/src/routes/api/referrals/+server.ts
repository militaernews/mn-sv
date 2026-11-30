import { json } from '@sveltejs/kit';
import { readAccess } from '#lib/server/auth/access.js';
import { recordInvite, referralStats } from '#lib/server/billing/referrals.js';

export const prerender = false;

export async function GET({ cookies }) {
	const access = readAccess(cookies);
	if (!access) return json({ stats: { invited: 0, converted: 0 } });
	return json({ stats: await referralStats(access.uid) });
}

export async function POST({ request, cookies }) {
	const access = readAccess(cookies);
	if (!access) return json({ ok: false });
	const { ref } = (await request.json().catch(() => ({}))) as { ref?: number };
	if (typeof ref === 'number' && Number.isFinite(ref)) await recordInvite(ref, access.uid);
	return json({ ok: true });
}
