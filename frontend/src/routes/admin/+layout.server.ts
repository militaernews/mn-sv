import { guardAdmin } from '#lib/server/admin/console.js';

// Admin pages are personal and live: never prerendered, never cached publicly.
export const prerender = false;

/** The admin console's one access check. Pages `await parent()` before they
 * touch the backend, and actions are wrapped in `adminAction`. */
export const load = (event) => {
	guardAdmin(event);
	return { checkedAt: Date.now() };
};
