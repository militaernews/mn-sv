import { error, redirect } from '@sveltejs/kit';
import { setAccess, verifyAccess } from '#lib/server/auth/access.js';
import { setPass } from '#lib/server/data/dataApi.js';

export const prerender = false;

/** The bot sends this one-click link after a confirmed Stars payment. */
export const load = async ({ url, cookies }) => {
	const token = String(url.searchParams.get('token') ?? '');
	const access = verifyAccess(token);
	if (!access) error(400, 'Invalid or expired activation link');
	setAccess(cookies, access);
	// Keep the pass on the account, so other devices get it without the link.
	if (access.plan === 'pro' || access.plan === 'max') {
		await setPass(access.uid, access.plan, access.exp).catch(() => {});
	}
	redirect(302, '/profile?paid=1');
};
