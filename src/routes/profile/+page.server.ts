import { readSession } from '#lib/server/auth.js';
import { PRO_DAILY_LIMIT, readAccess, usageOf } from '#lib/server/access.js';
import { getUsage } from '#lib/server/dataApi.js';
import { dailyLimit } from '#lib/limits.js';
import { canManageUsers, canUseBrandTools, roleLabel } from '#lib/server/roles.js';
import { recordInvite, referralStats } from '#lib/server/referrals.js';
import { DOCS } from '#lib/docs.js';
import { SITE_URL } from '#lib/site.js';

export const prerender = false;

export const load = async ({ url, cookies }) => {
	const session = readSession(cookies);
	const access = readAccess(cookies);
	const ref = Number(url.searchParams.get('ref') ?? 0);
	if (Number.isFinite(ref) && ref > 0) {
		cookies.set('mn-ref', String(ref), {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			maxAge: 60 * 60 * 24 * 30
		});
		if (access) await recordInvite(ref, access.uid);
	}

	const docs = DOCS.map((doc) => ({
		href: doc.href,
		name: { de: doc.text.de.name, en: doc.text.en.name },
		summary: { de: doc.text.de.summary, en: doc.text.en.summary }
	}));

	const plan = access?.plan ?? 'free';
	const times = access ? (await getUsage(access.uid)).used : [];
	return {
		daily: dailyLimit(times, PRO_DAILY_LIMIT),
		user: session && { name: session.name, provider: session.provider },
		plan,
		role: roleLabel(plan),
		canBrand: canUseBrandTools(plan),
		canManage: canManageUsers(plan),
		exp: access?.exp ?? 0,
		usage: access ? await usageOf(access) : { used: 0, limit: 0, unlimited: false },
		docs,
		referral: {
			code: access?.uid ?? 0,
			url: access ? `${SITE_URL}/profile?ref=${access.uid}` : '',
			stats: access ? await referralStats(access.uid) : { invited: 0, converted: 0 }
		}
	};
};
