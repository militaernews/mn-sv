import { randomBytes } from 'node:crypto';
import { error, json } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import {
	createEditorInvite,
	listEditorInvites,
	revokeEditorInvite,
	type EditorInvite
} from '#lib/server/data/dataApi.js';
import { track } from '#lib/server/telemetry/telemetry.js';
import { SITE_URL } from '#lib/site.js';

export const prerender = false;

const withUrl = (invite: EditorInvite) => ({
	...invite,
	url: `${SITE_URL}/invite/${invite.code}`
});

export async function GET({ locals }) {
	requireRight(locals, 'admin');
	return json({ invites: (await listEditorInvites()).map(withUrl) });
}

export async function POST({ request, cookies, locals }) {
	requireRight(locals, 'admin');
	const body = (await request.json().catch(() => ({}))) as {
		telegramId?: number;
		days?: number;
		username?: string;
	};
	const telegramId = Number(body.telegramId);
	if (!Number.isInteger(telegramId) || telegramId <= 0) throw error(400, 'Invalid Telegram id');
	const username =
		String(body.username ?? '')
			.trim()
			.slice(0, 64) || null;
	const code = randomBytes(12).toString('base64url');
	const days = Math.min(Math.max(Number(body.days) || 7, 1), 90);
	const createdBy = requireRight(locals, 'admin').uid;
	await createEditorInvite(code, telegramId, createdBy, days, username);
	await track(request, cookies, 'editor_invite_create', code, { telegramId, createdBy, username });
	return json({
		invite: withUrl({
			code,
			telegramId,
			createdBy,
			createdAt: Date.now(),
			expiresAt: Date.now() + days * 86_400_000,
			usedAt: null,
			revokedAt: null,
			username
		})
	});
}

export async function DELETE({ request, cookies, locals }) {
	requireRight(locals, 'admin');
	const body = (await request.json().catch(() => ({}))) as { code?: string };
	const code = String(body.code ?? '').slice(0, 64);
	if (!code) throw error(400, 'Missing code');
	await revokeEditorInvite(code);
	await track(request, cookies, 'editor_invite_revoke', code);
	return json({ ok: true });
}
