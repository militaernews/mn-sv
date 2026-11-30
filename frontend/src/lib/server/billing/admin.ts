/** Strict admin guard shared by telemetry and invite administration. */
import { error } from '@sveltejs/kit';
import { isAdminRequest, readAccess } from '../auth/access.js';
import { readSession } from '../auth/auth.js';

type Cookies = import('@sveltejs/kit').Cookies;

export function requireAdmin(request: Request, cookies: Cookies): void {
	if (!isAdminRequest(request, cookies)) throw error(403, 'Admins only');
}

/** Telegram user id of the acting admin, for auditing invite creation. */
export function adminUid(cookies: Cookies): number {
	const access = readAccess(cookies);
	if (access?.plan === 'admin') return access.uid;
	return Number(readSession(cookies)?.sub) || 0;
}
