import { error } from '@sveltejs/kit';
import {
	actionFail,
	actionOk,
	adminActions,
	backendWrite,
	section
} from '#lib/server/admin/console.js';
import { grantRoleAction, revokeRoleAction } from '#lib/server/admin/roleActions.js';
import {
	builtInRole,
	countingPass,
	giftHistory,
	grantFor,
	invitedUntil,
	knownPurchases,
	passHistory,
	routeUid,
	seenPlan,
	userIdentity,
	userLabel,
	userLimits
} from '#lib/server/admin/users.js';
import { dailyLimit } from '#lib/limits.js';
import { PRO_DAILY_LIMIT } from '#lib/server/auth/access.js';
import { fetchRecentPayments } from '#lib/server/billing/subscriptions.js';
import {
	getAdminUser,
	getPass,
	listEditorInvites,
	listRoles,
	resetUsage
} from '#lib/server/data/dataApi.js';
import { track } from '#lib/server/telemetry/telemetry.js';

export const load = async ({ parent, params, locals }) => {
	await parent();
	const uid = routeUid(params.uid);
	if (uid === null) error(404, 'Unknown user');

	const [detail, roles, invites, payments] = await Promise.all([
		section(() => getAdminUser(uid)),
		section(() => listRoles()),
		section(() => listEditorInvites()),
		fetchRecentPayments()
	]);
	const checkedAt = Date.now();
	if (!detail.ok) return { uid, checkedAt, user: detail };

	const user = detail.data;
	const identity = userIdentity(user.login);
	const grant = roles.ok ? grantFor(identity, roles.data) : null;
	const builtIn = grant ? null : builtInRole(identity);
	const stored = await section(() => getPass(identity.telegramId ?? 0));
	const known = passHistory(
		uid,
		user.gifts,
		knownPurchases(uid, user.history, payments),
		checkedAt,
		user.rewards
	);
	const active = countingPass(known, stored.ok ? stored.data : null, checkedAt);
	const passes = { ...known, active };
	const gifts = giftHistory(user.gifts, passes, checkedAt);
	const lastRole = user.history[0]?.role ?? null;
	const seen = active ? null : seenPlan(lastRole, user.lastAt, checkedAt);
	/** Stands in for what is stored while that cannot be read. */
	const unsure = !grant && !builtIn && (!roles.ok || (!invites.ok && lastRole === 'editor'));
	const seenRole = unsure && (lastRole === 'editor' || lastRole === 'admin') ? lastRole : null;
	const invited = invites.ok ? invitedUntil(invites.data, identity.telegramId, checkedAt) : null;
	const direct = builtIn ?? seenRole ?? (invited ? ('editor' as const) : null);
	const limits = userLimits(
		grant ?? (direct ? { role: direct } : null),
		active ?? (seen ? { plan: seen } : null),
		user.usage.used24h,
		PRO_DAILY_LIMIT
	);
	return {
		uid,
		checkedAt,
		user: {
			ok: true as const,
			data: {
				/** The backend answers for every number; an empty answer means nobody has it. */
				known: Boolean(
					user.events || user.usage.usedTotal || user.gifts.length || user.rewards.length
				),
				/** The viewer looks at their own account. */
				self: locals.viewer?.uid === uid,
				label: userLabel(uid, identity),
				identity,
				firstName: user.firstName ?? '',
				username: user.username ?? null,
				grant,
				builtIn,
				rolesError: roles.ok ? null : roles.error,
				passError: stored.ok ? null : stored.error,
				/** A paid plan of the last visit without a pass that is known here. */
				seen,
				seenRole,
				/** Editor through an invite until then. */
				invited,
				lastRole,
				events: user.events,
				firstAt: user.firstAt,
				lastAt: user.lastAt,
				usage: user.usage,
				limits,
				/** The same figures the person sees in the profile. */
				daily: limits.limit ? dailyLimit(user.usage.usedAt, limits.limit, checkedAt) : null,
				referrals: user.referrals,
				passes,
				gifts,
				history: user.history
			}
		}
	};
};

export const actions = adminActions({
	grantRole: grantRoleAction,
	revokeRole: revokeRoleAction,
	resetUsage: async ({ request, cookies }) => {
		const uid = routeUid(String((await request.formData()).get('uid') ?? ''));
		if (uid === null) return actionFail(400, 'adminUsersInvalid');
		const failed = await backendWrite(() => resetUsage(uid));
		if (failed) return failed;
		await track(request, cookies, 'usage_reset', String(uid)).catch(() => {});
		return actionOk('adminUsersUsageReset');
	}
});
