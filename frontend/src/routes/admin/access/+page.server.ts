import { randomBytes } from 'node:crypto';
import { requireRight } from '#lib/server/auth/viewer.js';
import {
	actionFail,
	actionOk,
	adminActions,
	backendWrite,
	section
} from '#lib/server/admin/console.js';
import { parseInvite, parseInviteRevoke } from '#lib/server/admin/forms.js';
import { grantRoleAction, revokeRoleAction } from '#lib/server/admin/roleActions.js';
import {
	createEditorInvite,
	listEditorInvites,
	listRoles,
	revokeEditorInvite
} from '#lib/server/data/dataApi.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import { SITE_URL } from '#lib/site.js';

export const load = async ({ parent }) => {
	await parent();
	const now = Date.now();
	const [roles, invites] = await Promise.all([
		section(async () => (await listRoles()).sort((a, b) => b.grantedAt - a.grantedAt)),
		section(async () =>
			(await listEditorInvites())
				.map((invite) => ({
					...invite,
					url: `${SITE_URL}/invite/${invite.code}`,
					status: invite.usedAt
						? ('used' as const)
						: invite.revokedAt
							? ('revoked' as const)
							: invite.expiresAt <= now
								? ('expired' as const)
								: ('open' as const)
				}))
				.sort((a, b) => b.createdAt - a.createdAt)
		)
	]);
	return { roles, invites };
};

export const actions = adminActions({
	grantRole: grantRoleAction,
	revokeRole: revokeRoleAction,
	createInvite: async ({ request, cookies, locals }) => {
		const parsed = parseInvite(await request.formData());
		if (!parsed.ok) return actionFail(400, parsed.message);
		const { telegramId, username, days } = parsed.value;
		const code = randomBytes(12).toString('base64url');
		const createdBy = requireRight(locals, 'admin').uid;
		const failed = await backendWrite(() =>
			createEditorInvite(code, telegramId, createdBy, days, username)
		);
		if (failed) return failed;
		await track(request, cookies, 'editor_invite_create', code, {
			telegramId,
			createdBy,
			username
		}).catch(() => {});
		return actionOk('adminInvitesCreated', `${SITE_URL}/invite/${code}`);
	},
	revokeInvite: async ({ request, cookies }) => {
		const parsed = parseInviteRevoke(await request.formData());
		if (!parsed.ok) return actionFail(400, parsed.message);
		const failed = await backendWrite(() => revokeEditorInvite(parsed.value.code));
		if (failed) return failed;
		await track(request, cookies, 'editor_invite_revoke', parsed.value.code).catch(() => {});
		return actionOk('adminInvitesRevokedDone');
	}
});
