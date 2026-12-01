import { randomBytes } from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import {
	createEditorInvite,
	listEditorInvites,
	listRoles,
	revokeEditorInvite,
	setRole,
	type EditorInvite,
	type IdentityRoleRow
} from '#lib/server/data/dataApi.js';
import { readAdminTelemetry, track } from '#lib/server/telemetry/telemetry.js';
import { getUser, updateUser } from '#lib/server/newsmix/newsmixApi.js';
import { SITE_URL } from '#lib/site.js';

export const prerender = false;

export const load = async ({ locals }) => {
	requireRight(locals, 'admin');
	const telemetry = await readAdminTelemetry(14);
	const invites: EditorInvite[] = (await listEditorInvites()).map((invite) => ({
		...invite,
		url: `${SITE_URL}/invite/${invite.code}`
	}));
	const roles: IdentityRoleRow[] = await listRoles();
	return { telemetry, invites, roles, adminUid: locals.viewer.uid };
};

export const actions = {
	setIdentityRole: async ({ request, cookies, locals }) => {
		requireRight(locals, 'admin');
		const form = await request.formData();
		const provider = String(form.get('provider') ?? 'google');
		const value = String(form.get('value') ?? '').trim();
		const role = String(form.get('role') ?? '');
		let subject: string;
		if (value.startsWith('email:') || value.startsWith('tg:')) {
			// Revoke forms post the stored subject verbatim.
			subject = value.toLowerCase();
		} else if (provider === 'telegram') {
			const id = Number(value);
			if (!Number.isInteger(id) || id <= 0) return fail(400, { message: 'adminRolesInvalid' });
			subject = `tg:${id}`;
		} else {
			if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))
				return fail(400, { message: 'adminRolesInvalid' });
			subject = `email:${value.toLowerCase()}`;
		}
		if (!['admin', 'editor', ''].includes(role)) return fail(400, { message: 'adminRolesInvalid' });
		await setRole(subject, role === '' ? null : (role as 'admin' | 'editor'));
		// Newsmix moderation uses users.is_admin; keep it in step with the role.
		const user = subject.startsWith('email:')
			? await getUser({ email: subject.slice('email:'.length) })
			: await getUser({ telegramId: Number(subject.slice('tg:'.length)) });
		if (user) await updateUser(user.id, { isAdmin: role === 'admin' });
		await track(request, cookies, 'identity_role_set', subject, { role: role || 'none' });
		return { success: true };
	},
	create: async ({ request, cookies, locals }) => {
		requireRight(locals, 'admin');
		const form = await request.formData();
		const telegramId = Number(form.get('telegramId'));
		if (!Number.isInteger(telegramId) || telegramId <= 0) {
			return fail(400, { message: 'Invalid Telegram id' });
		}
		const username =
			String(form.get('username') ?? '')
				.trim()
				.slice(0, 64) || null;
		const days = Math.min(Math.max(Number(form.get('days')) || 7, 1), 90);
		const code = randomBytes(12).toString('base64url');
		const createdBy = requireRight(locals, 'admin').uid;
		await createEditorInvite(code, telegramId, createdBy, days, username);
		await track(request, cookies, 'editor_invite_create', code, {
			telegramId,
			createdBy,
			username
		});
		return { success: true };
	},
	revoke: async ({ request, cookies, locals }) => {
		requireRight(locals, 'admin');
		const form = await request.formData();
		const code = String(form.get('code') ?? '').slice(0, 64);
		if (!code) return fail(400, { message: 'Missing code' });
		await revokeEditorInvite(code);
		await track(request, cookies, 'editor_invite_revoke', code);
		return { success: true };
	}
};
