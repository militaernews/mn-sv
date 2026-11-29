import { readSession } from '#lib/server/auth.js';
import { readAccess } from '#lib/server/access.js';
import { roleLabel } from '#lib/server/roles.js';

export const prerender = false;

export const load = ({ cookies }) => {
	const session = readSession(cookies);
	const access = readAccess(cookies);
	const plan = access?.plan ?? 'free';
	return {
		plan,
		role: roleLabel(plan),
		exp: access?.exp ?? 0,
		telegram: session?.provider === 'telegram',
		next: cookies.get('mn-next') || '/viz'
	};
};
