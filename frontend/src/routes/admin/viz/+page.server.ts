import { section } from '#lib/server/admin/console.js';
import { storedCollections } from '#lib/server/admin/viz.js';
import { getVizCollections } from '#lib/server/data/dataApi.js';

/** What the picture archive holds and what its search index knows. Each can fail on its own. */
export const load = async ({ parent }) => {
	await parent();
	const [stored, indexed] = await Promise.all([
		section(storedCollections),
		section(getVizCollections)
	]);
	return { stored, indexed, checkedAt: Date.now() };
};
