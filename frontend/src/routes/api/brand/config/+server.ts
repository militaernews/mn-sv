import { json } from '@sveltejs/kit';
import { isAdminRequest, isBrandRequest } from '#lib/server/auth/access.js';

export const prerender = false;

export function GET({ request, cookies }) {
	return json({
		admin: isAdminRequest(request, cookies),
		custom: isBrandRequest(request, cookies)
	});
}
