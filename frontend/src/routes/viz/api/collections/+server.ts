import { proxyToBackend } from '#lib/server/core/backend.js';
import type { RequestHandler } from './$types';

/** Same-origin collection list, including the indexed item count. */
export const GET: RequestHandler = async ({ getClientAddress }) =>
	proxyToBackend('/api/collections', {}, getClientAddress());
