import { readSession } from '#lib/server/auth/auth.js';
import { readAccess } from '#lib/server/auth/access.js';
import { roleLabel } from '#lib/server/auth/roles.js';

export const prerender = false;

export const load = ({ url, cookies }) => {
	const session = readSession(cookies);
	const access = readAccess(cookies);
	const plan = access?.plan ?? 'free';
	return {
		plan,
		role: roleLabel(plan),
		exp: access?.exp ?? 0,
		telegram: session?.provider === 'telegram',
		// Set when a paywalled tool sent the visitor here, not when they came to compare plans.
		next: url.searchParams.get('next') ?? '',
		gated: url.searchParams.has('next')
	};
};
