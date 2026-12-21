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
	giftHistory,
	grantFor,
	passHistory,
	routeUid,
	userIdentity,
	userLabel,
	userLimits
} from '#lib/server/admin/users.js';
import { PRO_DAILY_LIMIT } from '#lib/server/auth/access.js';
import { fetchRecentPayments } from '#lib/server/billing/subscriptions.js';
import { getAdminUser, listRoles, resetUsage } from '#lib/server/data/dataApi.js';
import { track } from '#lib/server/telemetry/telemetry.js';

export const load = async ({ parent, params }) => {
	await parent();
	const uid = routeUid(params.uid);
	if (uid === null) error(404, 'Unknown user');

	const [detail, roles, payments] = await Promise.all([
		section(() => getAdminUser(uid)),
		section(() => listRoles()),
		fetchRecentPayments()
	]);
	if (!detail.ok) return { uid, user: detail };

	const user = detail.data;
	const identity = userIdentity(user.login);
	const grant = roles.ok ? grantFor(identity, roles.data) : null;
	const passes = passHistory(uid, user.gifts, payments);
	const gifts = giftHistory(user.gifts, passes);
	const limits = userLimits(grant, passes.active, user.usage.used24h, PRO_DAILY_LIMIT);
	return {
		uid,
		user: {
			ok: true as const,
			data: {
				label: userLabel(uid, identity),
				identity,
				firstName: user.firstName ?? '',
				username: user.username ?? null,
				grant,
				rolesUnavailable: !roles.ok,
				lastRole: user.history[0]?.role ?? null,
				events: user.events,
				firstAt: user.firstAt,
				lastAt: user.lastAt,
				usage: user.usage,
				limits,
				referrals: user.referrals,
				rewards: user.rewards,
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
