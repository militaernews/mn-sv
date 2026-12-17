import { error, json } from '@sveltejs/kit';
import { ACCESS_COOKIE } from '#lib/server/auth/access.js';
import { hasRole } from '#lib/rights.js';

export const prerender = false;

/** The signed-in user's MCP bearer token: the value of the mn-access pass.
 *  Returned on demand so the token never sits in a prerendered page. */
export function GET({ cookies, locals, setHeaders }) {
	if (!locals.viewer.signedIn) error(401, 'Sign in first');
	if (!hasRole(locals.viewer.role, 'max'))
		error(403, 'An active Max pass or an editor role is required');
	const token = cookies.get(ACCESS_COOKIE);
	if (!token) error(401, 'No access pass');
	setHeaders({ 'cache-control': 'private, no-store' });
	return json({ token });
}
