import type { PageServerLoad } from './$types';
import { corpus } from '#lib/server/newsmix/newsmixApi.js';
import { getVizCollections } from '#lib/server/data/dataApi.js';
import { logError } from '#lib/server/core/errorLog.js';

/** The research page's figures: the corpus size and the media index per collection. */
export const load: PageServerLoad = async () => {
	const [figures, collections] = await Promise.all([
		corpus().catch((cause) => {
			logError('research page: corpus', cause);
			return null;
		}),
		getVizCollections().catch((cause) => {
			logError('research page: collections', cause);
			return [];
		})
	]);
	// The knowledge collection belongs to the RAG, not the media search.
	const media = collections.filter((collection) => collection.name !== 'knowledge');
	return { corpus: figures, media };
};
