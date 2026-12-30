/** Login redirect/error helpers: next URLs stay local, errors are logged with a request id. */
import { randomUUID } from 'node:crypto';
import { redirect } from '@sveltejs/kit';
import { log } from '#lib/server/core/errorLog.js';
import { safeNext } from '#lib/safeNext.js';

/** Only allow same-site paths as `next`; no open redirects, no external URLs. */
export { safeNext };

export function loginError(code: string, next = '/'): never {
	const id = randomUUID().slice(0, 8);
	const target = safeNext(next);
	log('warn', 'auth', `login failed: ${code}`, { ref: id, next: target });
	const query = new URLSearchParams({ error: code, rid: id });
	if (target !== '/') query.set('next', target);
	redirect(302, `/login?${query.toString()}`);
}

/** External redirects (Google OAuth) need explicit permission in SvelteKit 3. */
export function externalRedirect(url: string): never {
	// SvelteKit matches full origins here, not bare hostnames.
	redirect(302, url, { external: ['https://accounts.google.com'] });
}
