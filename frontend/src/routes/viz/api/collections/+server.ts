import { proxyToBackend } from '#lib/server/core/backend.js';
import type { RequestHandler } from './$types';

/** Same-origin collection list, including the indexed item count. The list
 * changes only when items are ingested, so the CDN may keep it for a while. */
export const GET: RequestHandler = async ({ getClientAddress }) => {
	const response = await proxyToBackend('/api/collections', {}, getClientAddress());
	response.headers.set('cache-control', 'public, s-maxage=600, stale-while-revalidate=3600');
	return response;
};
