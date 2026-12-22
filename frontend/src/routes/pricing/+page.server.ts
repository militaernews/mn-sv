import { PRO_DAILY_LIMIT } from '#lib/server/auth/access.js';

export const prerender = false;

export const load = ({ url, locals }) => {
	const { viewer } = locals;
	return {
		role: viewer.role,
		exp: viewer.pass?.exp ?? 0,
		// A pass only reaches people who signed in with Telegram; `null` when signed out.
		provider: viewer.signedIn ? viewer.provider : null,
		dailyLimit: PRO_DAILY_LIMIT,
		// Set when a paywalled tool sent the visitor here, not when they came to compare plans.
		next: url.searchParams.get('next') ?? '',
		gated: url.searchParams.has('next')
	};
};
