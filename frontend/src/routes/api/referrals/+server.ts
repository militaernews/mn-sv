import { json } from '@sveltejs/kit';
import { recordInvite, referralStats } from '#lib/server/billing/referrals.js';

export const prerender = false;

export async function GET({ locals }) {
	const viewer = locals.viewer;
	if (!viewer?.signedIn || !viewer.uid) return json({ stats: { invited: 0, converted: 0 } });
	return json({ stats: await referralStats(viewer.uid) });
}

export async function POST({ request, locals }) {
	const viewer = locals.viewer;
	if (!viewer?.signedIn || !viewer.uid) return json({ ok: false });
	const { ref } = (await request.json().catch(() => ({}))) as { ref?: number };
	if (typeof ref === 'number' && Number.isFinite(ref)) await recordInvite(ref, viewer.uid);
	return json({ ok: true });
}
