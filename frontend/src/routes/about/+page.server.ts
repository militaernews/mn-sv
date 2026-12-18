import { getReach } from '#lib/server/data/reach.js';
import type { PageServerLoad } from './$types';

// Rendered on demand so the audience figures are live. Not publicly cached:
// the shell carries the viewer, so a CDN copy would show one visitor's header
// to everyone else.
export const prerender = false;

export const load: PageServerLoad = async () => {
	return { reach: await getReach() };
};
