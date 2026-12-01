import { readSession } from '#lib/server/auth/auth.js';
import { PRO_DAILY_LIMIT, readAccess, setAccess, usageOf } from '#lib/server/auth/access.js';
import { claimReferralReward, getUsage } from '#lib/server/data/dataApi.js';
import { dailyLimit } from '#lib/limits.js';
import { roleLabel } from '#lib/server/auth/roles.js';
import { rightsFor } from '#lib/rights.js';
import { recordInvite, referralId, referralStats } from '#lib/server/billing/referrals.js';
import { DOCS } from '#lib/docs.js';
import { SITE_URL } from '#lib/site.js';

export const prerender = false;

export const load = async ({ url, cookies }) => {
	const session = readSession(cookies);
	const access = readAccess(cookies);
	const ref = Number(url.searchParams.get('ref') ?? 0);
	const visitorId = referralId(cookies);
	if (Number.isFinite(ref) && ref > 0) {
		cookies.set('mn-ref', String(ref), {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			maxAge: 60 * 60 * 24 * 30
		});
		// Record the visit even before a pass is activated. A later Stars
		// payment converts the same id (see /api/stars).
		if (visitorId) await recordInvite(ref, visitorId);
	}

	const docs = DOCS.map((doc) => ({
		href: doc.href,
		name: { de: doc.text.de.name, en: doc.text.en.name },
		summary: { de: doc.text.de.summary, en: doc.text.en.summary }
	}));

	const plan = access?.plan ?? 'free';
	const times = access ? (await getUsage(access.uid)).used : [];
	const referrer = visitorId ?? 0;
	const stats = referrer ? await referralStats(referrer) : { invited: 0, converted: 0 };
	let reward: { exp: number } | null = null;
	// Ten converted invites give a one-time week of Pro.
	if (referrer && stats.converted >= 10 && !['admin', 'editor', 'max'].includes(plan)) {
		const granted = await claimReferralReward(referrer).catch(() => false);
		if (granted) {
			const exp = Date.now() + 7 * 86_400_000;
			setAccess(cookies, { uid: referrer, plan: 'pro', exp });
			reward = { exp };
		}
	}
	const shownPlan = reward ? 'pro' : plan;
	return {
		reward,
		daily: dailyLimit(times, PRO_DAILY_LIMIT),
		user: session && { name: session.name, provider: session.provider },
		telegram: session?.provider === 'telegram',
		vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? '',
		plan: shownPlan,
		role: roleLabel(shownPlan),
		canBrand: rightsFor(shownPlan).has('brand'),
		canManage: rightsFor(shownPlan).has('admin'),
		exp: access?.exp ?? 0,
		usage: access ? await usageOf(access) : { used: 0, limit: 0, unlimited: false },
		docs,
		referral: {
			code: referrer,
			url: referrer ? `${SITE_URL}/invite/${referrer}` : '',
			stats
		}
	};
};
