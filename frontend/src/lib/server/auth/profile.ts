/** The display identity behind a login, kept for the admin overview. */
import type { Cookies } from '@sveltejs/kit';
import { readAccess } from './access.js';
import { saveUserProfile } from '../data/dataApi.js';

/** Store first name and username under the uid the admin console lists.
 *
 * The uid is the same one telemetry uses: the pass's account when there is
 * one, else the session subject (Telegram and Google both use numeric ids).
 * Best effort - a login must work while the data API is down. */
export async function rememberProfile(
	cookies: Cookies,
	user: { sub: string; firstName?: string; username?: string }
): Promise<void> {
	const uid = readAccess(cookies)?.uid ?? (Number(user.sub) || 0);
	if (!uid || !user.firstName) return;
	await saveUserProfile({
		uid,
		firstName: user.firstName,
		username: user.username ?? null
	}).catch(() => undefined);
}
