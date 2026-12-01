/** Login redirect/error helpers: next URLs stay local, errors are logged with a request id. */
import { randomUUID } from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import { log } from '#lib/server/core/errorLog.js';

/** Only allow same-site paths as `next`; no open redirects, no external URLs. */
export function safeNext(value: string | null | undefined): string {
	if (!value) return '/';
	if (!value.startsWith('/') || value.startsWith('//') || /[\r\n]/.test(value)) return '/';
	return value;
}

export function loginError(code: string, next = '/'): never {
	const id = randomUUID().slice(0, 8);
	log('warn', 'auth', `login failed: ${code}`, { ref: id, next });
	redirect(302, `/login?error=${encodeURIComponent(code)}&rid=${id}`);
}

/** External redirects (Google OAuth) need explicit permission in SvelteKit 3. */
export function externalRedirect(url: string): never {
	// SvelteKit matches full origins here, not bare hostnames.
	redirect(302, url, { external: ['https://accounts.google.com'] });
}
