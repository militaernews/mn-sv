import { json } from '@sveltejs/kit';
import { readSession } from '#lib/server/auth.js';
import { readAccess } from '#lib/server/access.js';

export const prerender = false;

export function GET({ cookies }) {
	const user = readSession(cookies);
	return json({
		user: user && { sub: user.sub, name: user.name, provider: user.provider },
		role: readAccess(cookies)?.plan ?? 'free'
	});
}
