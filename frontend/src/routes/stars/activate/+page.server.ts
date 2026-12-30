import { error, redirect } from '@sveltejs/kit';
import { setAccess, verifyAccess } from '#lib/server/auth/access.js';
import { setPass } from '#lib/server/data/dataApi.js';

export const prerender = false;

/** The bot sends this one-click link after a confirmed Stars payment. */
export const load = async ({ url, cookies }) => {
	const token = String(url.searchParams.get('token') ?? '');
	const verified = verifyAccess(token);
	// The bot only ever sends bought Pro and Max passes. Any other signed pass (an
	// admin's or editor's MCP token, say) must not turn into a role in this browser.
	if (!verified || (verified.plan !== 'pro' && verified.plan !== 'max')) {
		error(400, 'Invalid or expired activation link');
	}
	const access = { uid: verified.uid, plan: verified.plan, exp: verified.exp };
	setAccess(cookies, access);
	// Keep the pass on the account, so other devices get it without the link.
	// This is not a fresh Stars payment, so it must not add a purchase event.
	await setPass(access.uid, access.plan, access.exp, 'activation').catch(() => {});
	redirect(302, '/profile?paid=1');
};
