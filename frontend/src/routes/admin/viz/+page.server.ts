import { section } from '#lib/server/admin/console.js';
import { getVizCollections } from '#lib/server/data/dataApi.js';

/** A failing vector store degrades the panel, never the page. */
export const load = async ({ parent }) => {
	await parent();
	const collections = await section(getVizCollections);
	return { collections };
};
