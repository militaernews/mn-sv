import type { PageServerLoad } from './$types';
import { overview, overviewKey } from '#lib/server/newsmix/newsmixApi.js';
import { getVizCollections } from '#lib/server/data/dataApi.js';
import { logError } from '#lib/server/core/errorLog.js';
import { cached } from '#lib/server/core/cache.js';

/** The media index per collection and the languages and countries of the tracked sources.
 *
 *  The page is prerendered, so nothing here may be a promise: streamed values arrive in inline
 *  scripts, and the content security policy of a prerendered page only knows the scripts that
 *  existed when it was written. The slow corpus count comes from `/api/research/corpus`. */
export const load: PageServerLoad = async () => {
	const [collections, mix] = await Promise.all([
		cached('newsmix:collections', { ttlMs: 600_000, swr: true }, getVizCollections).catch(
			(cause) => {
				logError('research page: collections', cause);
				return [];
			}
		),
		cached(overviewKey(), { ttlMs: 600_000, swr: true }, overview).catch((cause) => {
			logError('research page: overview', cause);
			return null;
		})
	]);
	return {
		// The knowledge collection belongs to the RAG, not the media search.
		media: collections.filter((collection) => collection.name !== 'knowledge'),
		languages: (mix?.languages ?? []).map((row) => ({ code: row.language, sources: row.sources })),
		regions: (mix?.regions ?? []).map((row) => ({ code: row.region, sources: row.sources })),
		/** When these were read: the time of the build. */
		at: Date.now()
	};
};
