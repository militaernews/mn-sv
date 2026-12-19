import type { PageServerLoad } from './$types';
import { building } from '$app/env';
import { corpus, overview, overviewKey } from '#lib/server/newsmix/newsmixApi.js';
import { getVizCollections } from '#lib/server/data/dataApi.js';
import { logError } from '#lib/server/core/errorLog.js';
import { cached } from '#lib/server/core/cache.js';

/** The research page's figures: the corpus size, the media index per collection,
 *  and the language/country composition of the tracked sources. */
export const load: PageServerLoad = async () => {
	// The corpus counts scan the whole archive and can take many seconds, so they
	// are not awaited: SvelteKit streams them in after the rest of the page.
	const figures = cached('newsmix:corpus', { ttlMs: 3_600_000, swr: true }, corpus).catch(
		(cause) => {
			logError('research page: corpus', cause);
			return null;
		}
	);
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
	// The page is prerendered: a streamed value would arrive as an inline script that
	// the content security policy does not hash, so wait for it while building.
	return { corpus: building ? await figures : figures, media, languages, regions };
};
