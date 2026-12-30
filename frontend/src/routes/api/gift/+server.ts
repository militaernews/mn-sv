import { error, json } from '@sveltejs/kit';
import { readAccess, setAccess } from '#lib/server/auth/access.js';
import { mergePass } from '#lib/passMerge.js';
import { GiftUnavailableError, redeemGift, resetUsage, setPass } from '#lib/server/data/dataApi.js';
import { referralId } from '#lib/server/billing/referrals.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import { rateLimiter } from '#lib/server/core/rateLimit.js';

export const prerender = false;
const CODE = /^[A-Za-z0-9_-]{4,64}$/;
/** Failed redemptions allowed per address and per account in 15 minutes. */
const failures = rateLimiter(10, 15 * 60_000);

function address(get: () => string): string {
	try {
		return get();
	} catch {
		return 'unknown';
	}
}

export async function POST({ request, cookies, locals, getClientAddress }) {
	const body = (await request.json().catch(() => ({}))) as { code?: string };
	const code = String(body.code ?? '');
	if (!CODE.test(code)) throw error(400, 'Invalid gift code');
	const viewer = locals.viewer;
	if (!viewer?.signedIn) throw error(401, 'Sign in to redeem a gift code');
	const uid = viewer.uid || referralId(cookies);
	if (!uid) throw error(401, 'Sign in to redeem a gift code');

	// Codes are bearer secrets: slow down anyone trying to guess them.
	const keys = [`ip:${address(getClientAddress)}`, `uid:${uid}`];
	if (!keys.every((key) => failures.allowed(key))) {
		throw error(429, 'Too many attempts, try again later');
	}

	let gift;
	try {
		gift = await redeemGift(code, uid);
	} catch (err) {
		for (const key of keys) failures.hit(key);
		const reason = err instanceof GiftUnavailableError ? err.reason : 'unknown';
		return json({ error: reason }, { status: 409 });
	}

	if (gift.kind === 'reset') {
		await resetUsage(uid).catch(() => undefined);
		void track(request, cookies, 'gift_redeem', gift.kind, { days: 0 }).catch(() => {});
		return json({ kind: gift.kind, days: 0 });
	}

	const current = readAccess(cookies) ?? (viewer.pass as { plan: string; exp: number } | null);
	const merged = mergePass(current, gift.kind, gift.days);
	setAccess(cookies, { uid, plan: merged.plan, exp: merged.exp });
	await setPass(uid, merged.plan, merged.exp, 'gift').catch(() => undefined);
	void track(request, cookies, 'gift_redeem', gift.kind, { days: gift.days }).catch(() => {});
	return json({ kind: gift.kind, days: gift.days, exp: merged.exp });
}
