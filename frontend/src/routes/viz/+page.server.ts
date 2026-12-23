import { backendFetch } from '#lib/server/core/backend.js';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import type { CollectionInfo } from '#lib/viz/CollectionInfo.js';
import type { PageServerLoad } from './$types';

/** What the archive holds. Without an answer the page still searches everything. */
export const load: PageServerLoad = async () => {
	try {
		const collections = await cached('viz:collections', { ttlMs: 600_000, swr: true }, async () => {
			const response = await backendFetch('/api/collections', {
				signal: AbortSignal.timeout(5_000)
			});
			if (!response.ok) throw new Error(`viz /api/collections: ${response.status}`);
			return (await response.json()) as CollectionInfo[];
		});
		return { collections };
	} catch (error) {
		logError('viz page: collections', error);
		return { collections: [] as CollectionInfo[] };
	}
};
