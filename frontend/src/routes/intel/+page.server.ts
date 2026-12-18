import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { latestStories, overview } from '#lib/server/newsmix/newsmixApi.js';

/** Answers null instead of failing the page when one aggregate is unavailable. */
function guarded<T>(label: string, promise: Promise<T>): Promise<T | null> {
	return promise.catch((error) => {
		logError(label, error);
		return null;
	});
}

/** Aggregated collection figures for the Intel map and the cross-channel stories. */
// The page refreshes itself while open (and has a refresh button), which only
// works when it is rendered on demand; the aggregates are cached for 10 minutes.
export const prerender = false;

export const load = async () => {
	const [overviewData, stories] = await Promise.all([
		guarded(
			'intel page: overview',
			cached('newsmix:overview', { ttlMs: 600_000, swr: true }, overview)
		),
		guarded(
			'intel page: stories',
			cached('newsmix:stories', { ttlMs: 600_000, swr: true }, latestStories)
		)
	]);
	return { overview: overviewData, stories };
};
