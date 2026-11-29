// @ts-nocheck - migrated from the standalone Newsmix app.
// src/lib/server/telegram-auth.ts
// Shared by both Telegram auth paths: the Login Widget callback
// (routes/(public)/auth/callback/telegram) and the Telegram WebApp bootstrap
// (routes/(public)/auth/webapp), which verify a Telegram user two different
// ways but then need identical find-or-create + admin-sync behavior.
import { getUser, insertUser, updateUser } from './newsmixApi';
import type { User } from './schema';
const env = process.env;
import crypto from 'crypto';

function adminTelegramIds(): Set<number> {
	return new Set(
		(env.ADMIN_TELEGRAM_IDS ?? '')
			.split(',')
			.map((id) => id.trim())
			.filter(Boolean)
			.map(Number)
	);
}

export async function syncTelegramUser(
	telegramId: number,
	profile: { username: string | null; picture: string | null }
): Promise<User> {
	const existing = await getUser({ telegramId });
	const isAdmin = adminTelegramIds().has(telegramId);

	if (!existing) {
		const id = crypto.randomUUID();
		await insertUser({
			id,
			telegramId,
			username: profile.username,
			picture: profile.picture,
			isAdmin
		});
		return (await getUser({ id })) as User;
	}

	// Keep admin status in sync with ADMIN_TELEGRAM_IDS on every login,
	// mirroring ptb-nn's ADMINS list (which can change independently).
	if (existing.isAdmin !== isAdmin) {
		await updateUser(existing.id, { isAdmin });
		existing.isAdmin = isAdmin;
	}
	return existing;
}
