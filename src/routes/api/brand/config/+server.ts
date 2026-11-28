import { json } from '@sveltejs/kit';
import { isAdminRequest, readAccess } from '#lib/server/access.js';

export const prerender = false;

export function GET({ request, cookies }) {
	const access = readAccess(cookies);
	const admin = isAdminRequest(request, cookies);
	return json({ admin, custom: admin || access?.plan === 'max' });
}
