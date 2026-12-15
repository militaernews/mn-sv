import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { overview } from '#lib/server/newsmix/newsmixApi.js';

/** Aggregated collection figures for the Intel map; no per-user data. */
export const load = async () => {
	try {
		return { overview: await cached('newsmix:overview', { ttlMs: 600_000, swr: true }, overview) };
	} catch (error) {
		logError('intel page: overview', error);
		return { overview: null };
	}
};
