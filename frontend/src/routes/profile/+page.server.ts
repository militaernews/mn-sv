import { redirect } from '@sveltejs/kit';
import { readSession } from '#lib/server/auth/auth.js';
import { PRO_DAILY_LIMIT, readAccess, setAccess } from '#lib/server/auth/access.js';
import { claimReferralReward, getUsage, setPass } from '#lib/server/data/dataApi.js';
import { dailyLimit } from '#lib/limits.js';
import { mergePass } from '#lib/passMerge.js';
import { rightsFor } from '#lib/rights.js';
import { recordInvite, referralId, referralStats } from '#lib/server/billing/referrals.js';
import { SITE_URL } from '#lib/site.js';
import type { PageServerLoad } from './$types';

export const prerender = false;

/** Converted invites that unlock the one-time week of Pro. */
const REWARD_GOAL = 10;
const REWARD_DAYS = 7;
/** Plans that already include everything the reward would give. */
const NO_REWARD = ['admin', 'editor', 'max'];

export const load: PageServerLoad = async ({ url, cookies, locals }) => {
	const queryRef = Number(url.searchParams.get('ref') ?? 0);
	const storedRef = Number(cookies.get('mn-ref') ?? 0);
	const ref = Number.isFinite(queryRef) && queryRef > 0 ? queryRef : storedRef;
	const hasRef = Number.isFinite(ref) && ref > 0;
	if (hasRef) {
		// Kept through the sign-in so a later Stars payment converts the invite.
		cookies.set('mn-ref', String(ref), {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			maxAge: 60 * 60 * 24 * 30
		});
	}

	// The viewer is resolved from the same cookies; it also carries the fake
	// signed-in viewer of local development (MN_DEV_AUTH), which has no cookie.
	const viewer = locals.viewer;
	const session =
		readSession(cookies) ??
		(viewer.signedIn && viewer.provider
			? {
					sub: viewer.sub ?? '',
					name: viewer.name ?? '',
					provider: viewer.provider,
					email: viewer.email ?? undefined
				}
			: null);
	if (!session) redirect(302, '/login?next=%2Fprofile');

	const access = readAccess(cookies) ?? viewer.pass;
	const plan: string = access?.plan ?? 'free';
	const visitorId = referralId(cookies);
	const metered = Boolean(access) && !rightsFor(plan).has('unlimited');

	const [times, stats] = await Promise.all([
		access && metered ? getUsage(access.uid).then((row) => row.used) : null,
		visitorId ? referralStats(visitorId) : { invited: 0, converted: 0 },
		// Record the visit even before a pass is activated; storing the pass converts it.
		hasRef && visitorId ? recordInvite(ref, visitorId) : undefined
	]);

	const eligible = Boolean(visitorId) && !NO_REWARD.includes(plan);
	let reward: { exp: number } | null = null;
	if (visitorId && eligible && stats.converted >= REWARD_GOAL) {
		const granted = await claimReferralReward(visitorId).catch(() => false);
		if (granted) {
			const merged = mergePass(access, 'pro', REWARD_DAYS);
			setAccess(cookies, { uid: visitorId, plan: merged.plan, exp: merged.exp });
			await setPass(visitorId, merged.plan, merged.exp, 'reward').catch(() => undefined);
			reward = { exp: merged.exp };
		}
	}

	const shownPlan = reward ? 'pro' : plan;
	const usage = reward ? (times ?? []) : times;
	return {
		user: { name: session.name, provider: session.provider },
		// What the account signed in with; the page blurs it until tapped.
		identity: {
			provider: locals.viewer.provider ?? session.provider,
			telegram:
				session.provider === 'telegram'
					? locals.viewer.username
						? `@${locals.viewer.username}`
						: session.sub
					: null,
			email: locals.viewer.email ?? session.email ?? null
		},
		plan: shownPlan,
		exp: reward?.exp ?? access?.exp ?? 0,
		paid: url.searchParams.has('paid'),
		limitReached: url.searchParams.has('limit'),
		reward,
		daily: usage ? dailyLimit(usage, PRO_DAILY_LIMIT) : null,
		canBrand: rightsFor(shownPlan).has('brand'),
		canManage: rightsFor(shownPlan).has('admin'),
		vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? '',
		referral: {
			url: visitorId ? `${SITE_URL}/invite/${visitorId}` : '',
			invited: stats.invited,
			converted: stats.converted,
			goal: REWARD_GOAL,
			eligible: eligible && !reward
		}
	};
};
