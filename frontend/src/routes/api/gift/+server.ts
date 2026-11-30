import { error, json, type Cookies } from '@sveltejs/kit';
import { readAccess, setAccess } from '#lib/server/auth/access.js';
import { readSession } from '#lib/server/auth/auth.js';
import { verifyTelegram } from '#lib/server/auth/tg.js';
import { referralId } from '#lib/server/billing/referrals.js';
import { redeemGift, resetUsage } from '#lib/server/data/dataApi.js';

export const prerender = false;
const CODE = /^[A-Za-z0-9_-]{4,64}$/;
const DAY = 86_400_000;

function identity(request: Request, cookies: Cookies): number | null {
	const fromWebApp = verifyTelegram(request.headers.get('x-telegram-init-data') ?? '');
	return fromWebApp ?? referralId(cookies);
}

export async function POST({ request, cookies }) {
	const body = (await request.json().catch(() => ({}))) as { code?: string };
	const code = String(body.code ?? '');
	if (!CODE.test(code)) throw error(400, 'Invalid gift code');
	const uid = identity(request, cookies);
	if (!uid) throw error(401, 'Sign in to redeem a gift code');

	let gift;
	try {
		gift = await redeemGift(code, uid);
	} catch {
		throw error(409, 'Gift code already redeemed or invalid');
	}

	if (gift.kind === 'reset') {
		await resetUsage(uid).catch(() => undefined);
		return json({ kind: gift.kind, days: 0 });
	}

	const access = readAccess(cookies);
	const exp = Math.max(Date.now(), access?.exp ?? 0) + gift.days * DAY;
	setAccess(cookies, { uid, plan: gift.kind, exp });
	return json({ kind: gift.kind, days: gift.days, exp });
}
