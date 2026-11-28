import { json } from '@sveltejs/kit';
import { isAdminRequest } from '#lib/server/access.js';

export const prerender = false;

export function GET({ request, cookies }) {
	return json({ admin: isAdminRequest(request, cookies) });
}
