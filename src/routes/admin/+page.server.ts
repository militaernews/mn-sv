import { randomBytes } from 'node:crypto';
import { fail } from '@sveltejs/kit';
import { adminUid, requireAdmin } from '#lib/server/admin.js';
import {
	createEditorInvite,
	listEditorInvites,
	revokeEditorInvite,
	type EditorInvite
} from '#lib/server/dataApi.js';
import { readAdminTelemetry, track } from '#lib/server/telemetry.js';
import { SITE_URL } from '#lib/site.js';

export const prerender = false;

export const load = async ({ request, cookies }) => {
	requireAdmin(request, cookies);
	const telemetry = await readAdminTelemetry(14);
	const invites: EditorInvite[] = (await listEditorInvites()).map((invite) => ({
		...invite,
		url: `${SITE_URL}/invite/${invite.code}`
	}));
	return { telemetry, invites, adminUid: adminUid(cookies) };
};

export const actions = {
	create: async ({ request, cookies }) => {
		requireAdmin(request, cookies);
		const form = await request.formData();
		const telegramId = Number(form.get('telegramId'));
		if (!Number.isInteger(telegramId) || telegramId <= 0) {
			return fail(400, { message: 'Invalid Telegram id' });
		}
		const days = Math.min(Math.max(Number(form.get('days')) || 7, 1), 90);
		const code = randomBytes(12).toString('base64url');
		const createdBy = adminUid(cookies);
		await createEditorInvite(code, telegramId, createdBy, days);
		await track(request, cookies, 'editor_invite_create', code, { telegramId, createdBy });
		return { success: true };
	},
	revoke: async ({ request, cookies }) => {
		requireAdmin(request, cookies);
		const form = await request.formData();
		const code = String(form.get('code') ?? '').slice(0, 64);
		if (!code) return fail(400, { message: 'Missing code' });
		await revokeEditorInvite(code);
		await track(request, cookies, 'editor_invite_revoke', code);
		return { success: true };
	}
};
