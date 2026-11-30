/** Bridge the site's shared session into Newsmix's user/session tables.
 * Google and Telegram sign in through /login; Newsmix reuses that identity. */
import { getUser, insertUser, updateUser, type UserRow } from '#mix/server/newsmixApi.js';
import { syncTelegramUser } from '#mix/server/telegram-auth.js';
import type { AuthUser } from './auth.js';
import { getRole, roleSubject } from './dataApi.js';
import { fallbackRole } from './identityGrants.js';

export async function mixUserForSession(session: AuthUser): Promise<UserRow | null> {
	if (session.provider === 'telegram') {
		return syncTelegramUser(Number(session.sub), {
			username: session.name || null,
			picture: null
		});
	}

	// Legacy Google sessions carry no email claim. They still have a stable sub,
	// so give them a deterministic placeholder address instead of failing the
	// bridge (which used to bounce a signed-in admin to the Newsmix login).
	const email = session.email?.trim().toLowerCase() || `google-${session.sub}@users.local`;
	const subject = roleSubject(session);
	const role = (await getRole(subject).catch(() => null)) ?? fallbackRole(subject);
	const isAdmin = role === 'admin';

	const existing = await getUser({ email });
	if (existing) {
		const username = session.name || existing.username;
		if (Boolean(existing.isAdmin) !== isAdmin || existing.username !== username) {
			await updateUser(existing.id, { isAdmin, username });
			existing.isAdmin = isAdmin;
			existing.username = username;
		}
		return existing;
	}

	await insertUser({
		id: session.sub,
		email,
		username: session.name || email.split('@')[0],
		isAdmin
	});
	return getUser({ id: session.sub });
}
