import { json } from '@sveltejs/kit';
import { viewerPayload } from '#lib/server/auth/viewer.js';

export const prerender = false;

/** The viewer as the browser sees it: identity, role and named rights. */
export function GET({ locals, setHeaders }) {
	setHeaders({ 'cache-control': 'private, no-store' });
	return json(viewerPayload(locals.viewer));
}
