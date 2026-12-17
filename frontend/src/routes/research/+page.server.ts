import type { PageServerLoad } from './$types';
import { corpus, overview } from '#lib/server/newsmix/newsmixApi.js';
import { getVizCollections } from '#lib/server/data/dataApi.js';
import { logError } from '#lib/server/core/errorLog.js';

/** The research page's figures: the corpus size, the media index per collection,
 *  and the language/country composition of the tracked sources. */
export const load: PageServerLoad = async () => {
	const [figures, collections, mix] = await Promise.all([
		corpus().catch((cause) => {
			logError('research page: corpus', cause);
			return null;
		}),
		getVizCollections().catch((cause) => {
			logError('research page: collections', cause);
			return [];
		}),
		overview().catch((cause) => {
			logError('research page: overview', cause);
			return null;
		})
	]);
	// The knowledge collection belongs to the RAG, not the media search.
	const media = collections.filter((collection) => collection.name !== 'knowledge');
	// Every language and country the sources carry, not just the loudest ones.
	const languages = (mix?.languages ?? [])
		.filter((row) => row.sources > 0)
		.sort((a, b) => b.sources - a.sources || a.language.localeCompare(b.language));
	const regions = (mix?.regions ?? [])
		.filter((row) => row.sources > 0)
		.map((row) => ({ region: row.region, sources: row.sources }))
		.sort((a, b) => b.sources - a.sources || a.region.localeCompare(b.region));
	return { corpus: figures, media, languages, regions };
};
