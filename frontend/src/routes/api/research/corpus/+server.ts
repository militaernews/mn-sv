/** The size of the corpus as counted right now, for the research page.
 *
 *  The page itself is prerendered: a count taken while building would stay on it until the next
 *  deployment, also when it failed. So the page asks for it here, once it is needed. */
import { json } from '@sveltejs/kit';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { corpus } from '#lib/server/newsmix/newsmixApi.js';
import type { CorpusCount } from '#lib/research/corpus.js';

export const prerender = false;

/** The first count after a restart of the data API reads tables of many million rows. Giving
 *  up earlier would mean it never gets finished and stored. */
const LONGEST_COUNT_MS = 55_000;

async function count(): Promise<CorpusCount> {
	const figures = await corpus(AbortSignal.timeout(LONGEST_COUNT_MS));
	return { ...figures, at: Date.now() };
}

export async function GET() {
	try {
		const counted = await cached('research:corpus', { ttlMs: 3_600_000, swr: true }, count);
		// Shared by all readers: the count is the same for everybody and an hour old at most.
		return json(counted, {
			headers: { 'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400' }
		});
	} catch (cause) {
		logError('research: corpus', cause);
		return json(
			{ error: 'corpus_unavailable' },
			{ status: 503, headers: { 'cache-control': 'no-store' } }
		);
	}
}
