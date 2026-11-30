import { proxyToBackend } from '$lib/server/backend';
import type { RequestHandler } from './$types';

/** Same-origin thumbnail proxy: the browser never contacts viz-rs's private host. */
export const GET: RequestHandler = async ({ params, getClientAddress }) =>
	proxyToBackend(`/thumbs/${encodeURIComponent(params.key)}`, {}, getClientAddress());
