import { randomBytes } from 'node:crypto';
import { inviteAccessEnd, inviteOrder, inviteState } from '#lib/admin/access.js';
import { personName } from '#lib/admin/people.js';
import { mapSection } from '#lib/admin/section.js';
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
import { listPerson, roleHolders, roleSources } from '#lib/server/admin/users.js';
import {
	createEditorInvite,
	listAdminUsers,
	listEditorInvites,
	listRoles,
	revokeEditorInvite,
	roleSubject
} from '#lib/server/data/dataApi.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import { SITE_URL } from '#lib/site.js';

/** How many people the chooser and the lists know by name: those seen last. */
const PEOPLE = 200;

export const load = async ({ parent, locals }) => {
	await parent();
	const [roles, invites, users] = await Promise.all([
		section(() => listRoles()),
		section(() => listEditorInvites()),
		section(() => listAdminUsers('', PEOPLE))
	]);
	const checkedAt = Date.now();
	const sources = roleSources(roles, invites);
	const people = users.ok ? users.data.map((user) => listPerson(user, sources)) : [];
	const { provider, sub, email } = requireRight(locals, 'admin');
	return {
		checkedAt,
		people,
		/** Without it the lists show addresses and numbers only. */
		peopleError: users.ok ? null : users.error,
		holders: mapSection(roles, (rows) =>
			roleHolders({
				roles: rows,
				invites: sources.invites ?? [],
				people,
				self: provider && sub ? roleSubject({ provider, sub, email }) : null,
				now: checkedAt
			})
		),
		invites: mapSection(invites, (rows) =>
			inviteOrder(
				rows.map((invite) => {
					const subject = `tg:${invite.telegramId}`;
					const person = people.find((one) => one.subject === subject);
					const creator = people.find(({ uid }) => uid === invite.createdBy);
					return {
						...invite,
						state: inviteState(invite, checkedAt),
						url: `${SITE_URL}/invite/${invite.code}`,
						uid: person?.uid ?? null,
						name: person ? personName(person) : (invite.username ?? null),
						by: creator ? personName(creator) : null,
						/** A direct role makes an invite pointless. */
						role: sources.roles?.get(subject) ?? null,
						accessUntil: inviteAccessEnd(invite)
					};
				})
			)
		)
	};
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
