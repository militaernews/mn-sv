import { error, fail, redirect } from '@sveltejs/kit';
import { getEditorInvite, redeemEditorInvite } from '#lib/server/data/dataApi.js';
import { readSession } from '#lib/server/auth/auth.js';
import { readAccess, setAccess } from '#lib/server/auth/access.js';
import { syncTelegramUser } from '#lib/server/newsmix/telegram-auth.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import { logError } from '#lib/server/core/errorLog.js';

export const prerender = false;

const CODE = /^[A-Za-z0-9_-]{8,64}$/;

async function loadInvite(code: string) {
	try {
		return await getEditorInvite(code);
	} catch (err) {
		logError('[invite] could not read invite', err);
		throw error(503, 'Invite service unavailable');
	}
}

export const load = async ({ params, cookies }) => {
	// Numeric codes are referral links; random codes are one-time editor invites.
	if (/^\d+$/.test(params.code)) {
		const ref = Number(params.code);
		cookies.set('mn-ref', String(ref), {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			maxAge: 60 * 60 * 24 * 30
		});
		const { referralId, recordInvite } = await import('#lib/server/billing/referrals.js');
		const visitor = referralId(cookies);
		if (visitor) await recordInvite(ref, visitor);
		redirect(302, cookies.get('mn-session') ? '/profile' : '/login?next=%2Fprofile');
	}
	if (!CODE.test(params.code)) throw error(400, 'Invalid invite code');
	const invite = await loadInvite(params.code);
	if (!invite) throw error(404, 'Invite not found');
	const session = readSession(cookies);
	const uid = Number(session?.sub) || 0;
	const valid = !invite.usedAt && !invite.revokedAt && invite.expiresAt > Date.now();
	return {
		code: params.code,
		bot: 'MilitaerBot',
		telegramId: invite.telegramId,
		username: invite.username ?? null,
		expiresAt: invite.expiresAt,
		needsLogin: !session,
		wrongUser: Boolean(session && uid !== invite.telegramId),
		wrongProvider: Boolean(session && session.provider !== 'telegram'),
		available: valid
	};
};

export const actions = {
	default: async ({ params, cookies, request }) => {
		if (!CODE.test(params.code)) throw error(400, 'Invalid invite code');
		const invite = await loadInvite(params.code);
		if (!invite) throw error(404, 'Invite not found');
		const session = readSession(cookies);
		const uid = Number(session?.sub) || 0;
		if (!session || session.provider !== 'telegram' || uid !== invite.telegramId) {
			return fail(403, { message: 'This invite is bound to a different Telegram user.' });
		}
		let redeemed: boolean;
		try {
			redeemed = await redeemEditorInvite(params.code, uid);
		} catch (err) {
			logError('[invite] could not redeem invite', err);
			return fail(503, { message: 'The invite service is unavailable. Try again later.' });
		}
		if (!redeemed) {
			return fail(409, { message: 'This invite was already used, revoked or has expired.' });
		}
		// The admin may have chosen a display name for this account.
		await syncTelegramUser(uid, {
			username: null,
			picture: null,
			preferredUsername: invite.username ?? null
		}).catch((err) => logError('[invite] could not sync user', err));
		const now = Date.now();
		const before = readAccess(cookies);
		const base =
			before && (before.plan === 'pro' || before.plan === 'max')
				? { plan: before.plan, exp: before.exp }
				: undefined;
		setAccess(cookies, {
			uid,
			plan: 'editor',
			exp: Math.min(invite.expiresAt, now + 30 * 86_400_000),
			src: 'role',
			chk: now,
			...(base ? { base } : {})
		});
		await track(request, cookies, 'editor_invite_redeem', params.code, { uid });
		// The page shows the welcome animation and then opens the profile.
		return { welcome: true };
	}
};
