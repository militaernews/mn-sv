import { json } from '@sveltejs/kit';

export const prerender = false;

export function GET({ locals, setHeaders }) {
	setHeaders({ 'cache-control': 'private, no-store' });
	return json({
		admin: locals.viewer.rights.has('admin'),
		custom: locals.viewer.rights.has('brand')
	});
}
