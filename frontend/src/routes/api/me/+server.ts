import { json } from '@sveltejs/kit';
import { RIGHT_NAMES } from '#lib/rights.js';

export const prerender = false;

/** The viewer as the browser sees it: identity, role and named rights. */
export function GET({ locals, setHeaders }) {
	const { viewer } = locals;
	setHeaders({ 'cache-control': 'private, no-store' });
	return json({
		user: viewer.signedIn
			? { sub: viewer.sub, name: viewer.name, provider: viewer.provider }
			: null,
		role: viewer.role,
		rights: RIGHT_NAMES.filter((right) => viewer.rights.has(right)),
		expires: viewer.pass?.exp ?? null
	});
}
