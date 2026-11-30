import { error, redirect } from '@sveltejs/kit';
import { setAccess, verifyAccess } from '#lib/server/auth/access.js';

export const prerender = false;

/** The bot sends this one-click link after a confirmed Stars payment. */
export const load = ({ url, cookies }) => {
	const token = String(url.searchParams.get('token') ?? '');
	const access = verifyAccess(token);
	if (!access) error(400, 'Invalid or expired activation link');
	setAccess(cookies, access);
	redirect(302, '/profile?paid=1');
};
