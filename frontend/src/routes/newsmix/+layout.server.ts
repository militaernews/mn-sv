import type { LayoutServerLoad } from './$types';
import { hasRight } from '#lib/server/auth/viewer.js';
import { getFavorites } from '#lib/server/data/dataApi.js';

/** Who is browsing Newsmix and what the shared navigation may offer them.
 * Favourite ids are personal and streamed, so they never hold up the page. */
export const load: LayoutServerLoad = (event) => {
	const { viewer } = event.locals;
	const member = hasRight(event, 'apps');
	return {
		member,
		canModerate: hasRight(event, 'moderate'),
		favoriteIds: member && viewer.id ? getFavorites(viewer.id) : Promise.resolve([] as number[])
	};
};
