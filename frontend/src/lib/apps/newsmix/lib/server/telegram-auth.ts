// Shared by both Telegram auth paths: the Login Widget callback and the WebApp
// bootstrap verify a Telegram user differently, then use the same find-or-create.
import { getUser, insertUser, updateUser, type UserRow } from './newsmixApi';
import { getRole, roleSubject } from '#lib/server/data/dataApi.js';
import { fallbackRole } from '#lib/server/auth/identityGrants.js';
import crypto from 'crypto';

export interface TelegramProfile {
	username: string | null;
	picture: string | null;
	/** Set by an admin-created invite, overrides the handle Telegram reports. */
	preferredUsername?: string | null;
}

/** Admin status comes from the database-backed role store, never from env. */
async function isAdminId(telegramId: number): Promise<boolean> {
	const subject = roleSubject({ provider: 'telegram', sub: String(telegramId) });
	const role = await getRole(subject).catch(() => null);
	return (role ?? fallbackRole(subject)) === 'admin';
}

export async function syncTelegramUser(
	telegramId: number,
	profile: TelegramProfile
): Promise<UserRow> {
	const existing = await getUser({ telegramId });
	const admin = await isAdminId(telegramId);
	const username = profile.preferredUsername?.trim() || profile.username || null;

	if (!existing) {
		const id = crypto.randomUUID();
		await insertUser({
			id,
			telegramId,
			username,
			picture: profile.picture ?? null,
			isAdmin: admin
		});
		const created = await getUser({ id });
		if (!created) throw new Error('Could not create Telegram user');
		return created;
	}

	const changes: Record<string, unknown> = {};
	if (existing.isAdmin !== admin) changes.isAdmin = admin;
	if (username && existing.username !== username) changes.username = username;
	if (Object.keys(changes).length) {
		await updateUser(existing.id, changes);
		Object.assign(existing, changes);
	}
	return existing;
}
