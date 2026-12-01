import { publicCache } from '#lib/server/core/cache.js';
import { getReach } from '#lib/server/data/reach.js';
import type { PageServerLoad } from './$types';

// Rendered on demand so the audience figures are live; the CDN keeps it for 30 minutes.
export const prerender = false;

export const load: PageServerLoad = async ({ setHeaders }) => {
	setHeaders(publicCache(1800));
	return { reach: await getReach() };
};
