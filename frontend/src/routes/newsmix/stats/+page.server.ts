import type { PageServerLoad } from './$types';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { engagementRanking, overview } from '#lib/server/newsmix/newsmixApi.js';

/** The engagement ranking, or an empty one when it cannot be read. */
async function ranking() {
	try {
		return await cached('newsmix:engagement', { ttlMs: 600_000 }, engagementRanking);
	} catch (error) {
		logError('newsmix stats page: engagement', error);
		return { days: 30, channels: [] };
	}
}

/** Aggregates only, so one cached copy serves every viewer. */
export const load: PageServerLoad = async () => {
	const engagement = ranking();
	try {
		return {
			overview: await cached('newsmix:overview', { ttlMs: 600_000 }, overview),
			engagement: await engagement,
			loadError: false
		};
	} catch (error) {
		logError('newsmix stats page: overview', error);
		return { overview: null, engagement: await engagement, loadError: true };
	}
};
