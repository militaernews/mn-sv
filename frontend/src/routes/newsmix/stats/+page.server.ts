import type { PageServerLoad } from './$types';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { overview } from '#lib/server/newsmix/newsmixApi.js';

/** Aggregates only, so one cached copy serves every viewer. */
export const load: PageServerLoad = async () => {
	try {
		return {
			overview: await cached('newsmix:overview', { ttlMs: 600_000 }, overview),
			loadError: false
		};
	} catch (error) {
		logError('newsmix stats page: overview', error);
		return { overview: null, loadError: true };
	}
};
