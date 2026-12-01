import { randomBytes } from 'node:crypto';
import { requireRight } from '#lib/server/auth/viewer.js';
import {
	actionFail,
	actionOk,
	adminActions,
	backendWrite,
	section
} from '#lib/server/admin/console.js';
import {
	parseInvite,
	parseInviteRevoke,
	parseRoleGrant,
	parseRoleRevoke
} from '#lib/server/admin/forms.js';
import {
	createEditorInvite,
	listEditorInvites,
	listRoles,
	revokeEditorInvite,
	setRole,
	type IdentityRole
} from '#lib/server/data/dataApi.js';
import { getUser, updateUser } from '#lib/server/newsmix/newsmixApi.js';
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

/** Newsmix moderation uses users.is_admin; keep it in step with the role. Best effort. */
async function syncNewsmixAdmin(subject: string, role: IdentityRole | null) {
	try {
		const user = subject.startsWith('email:')
			? await getUser({ email: subject.slice('email:'.length) })
			: subject.startsWith('tg:')
				? await getUser({ telegramId: Number(subject.slice('tg:'.length)) })
				: null;
		if (user) await updateUser(user.id, { isAdmin: role === 'admin' });
	} catch {
		// The role itself is saved; Newsmix catches up on the next change.
	}
}

export const actions = adminActions({
	grantRole: async ({ request, cookies }) => {
		const parsed = parseRoleGrant(await request.formData());
		if (!parsed.ok) return actionFail(400, parsed.message);
		const { subject, role } = parsed.value;
		const failed = await backendWrite(() => setRole(subject, role));
		if (failed) return failed;
		await syncNewsmixAdmin(subject, role);
		await track(request, cookies, 'identity_role_set', subject, { role }).catch(() => {});
		return actionOk('adminRolesGranted', subject);
	},
	revokeRole: async ({ request, cookies }) => {
		const parsed = parseRoleRevoke(await request.formData());
		if (!parsed.ok) return actionFail(400, parsed.message);
		const { subject } = parsed.value;
		const failed = await backendWrite(() => setRole(subject, null));
		if (failed) return failed;
		await syncNewsmixAdmin(subject, null);
		await track(request, cookies, 'identity_role_set', subject, { role: 'none' }).catch(() => {});
		return actionOk('adminRolesRevoked', subject);
	},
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
