/** The single HTTP client for every backend call made by the SvelteKit server.
 *
 * The data API authorises `Authorization: Bearer` against a small allowlist;
 * viz-rs authorises `x-api-key`. Sending both headers lets one client talk to
 * either service - each simply ignores the header it does not use. Everything
 * about base URLs, credentials, timeouts and proxy error handling lives here.
 */

import { logBackendError } from './errorLog.js';

const env = process.env;

export interface BackendOptions extends RequestInit {
	/** Appended as query parameters; null, undefined and empty values are skipped. */
	query?: Record<string, unknown>;
	/** Passed to viz-rs as X-Forwarded-For so its per-client limits see the caller. */
	clientAddress?: string;
}

export const backendConfigured = () => Boolean(env.API_BASE_URL);
export const backendTokenConfigured = () => Boolean(env.BACKEND_API_KEY || env.TELEGRAM_BOT_TOKEN);

function backendUrl(path: string, query: BackendOptions['query']): string {
	const base = env.API_BASE_URL?.replace(/\/$/, '');
	if (!base) throw new Error('API_BASE_URL is not configured');
	const url = new URL(`${base}${path}`);
	for (const [key, value] of Object.entries(query ?? {})) {
		if (value !== undefined && value !== null && value !== '')
			url.searchParams.set(key, String(value));
	}
	return url.toString();
}

function backendHeaders(options: BackendOptions): Record<string, string> {
	const headers: Record<string, string> = {};
	new Headers(options.headers).forEach((value, key) => {
		headers[key] = value;
	});
	const token = env.BACKEND_API_KEY || env.TELEGRAM_BOT_TOKEN;
	if (token) {
		headers.authorization = `Bearer ${token}`;
		headers['x-api-key'] = token;
	}
	if (options.clientAddress) headers['x-forwarded-for'] = options.clientAddress;
	// Only JSON string bodies get a default content-type: FormData must keep its
	// automatically generated multipart boundary.
	if (typeof options.body === 'string' && !headers['content-type'])
		headers['content-type'] = 'application/json';
	return headers;
}

/** Fetch a backend path with the shared URL, credentials and timeout.
 * `clientAddress` may be passed as a third argument for legacy call sites. */
export function backendFetch(
	path: string,
	options: BackendOptions = {},
	clientAddress?: string
): Promise<Response> {
	const opts = clientAddress ? { ...options, clientAddress } : options;
	const { query, clientAddress: _clientAddress, ...init } = opts;
	return fetch(backendUrl(path, query), {
		...init,
		headers: backendHeaders(opts),
		signal: init.signal ?? AbortSignal.timeout(15_000)
	});
}

/** Fetch and parse JSON, with a caller-supplied label for useful errors. */
export async function backendJson<T = unknown>(
	path: string,
	options: BackendOptions = {},
	label = 'Data API'
): Promise<T> {
	const response = await backendFetch(path, options);
	if (!response.ok) {
		const error = new Error(`${label} ${options.method ?? 'GET'} ${path}: ${response.status}`);
		logBackendError(label, error);
		throw error;
	}
	return (await response.json()) as T;
}

/** For +server.ts proxy routes: turn config or transport failures into a clean 502. */
export async function proxyToBackend(
	path: string,
	options: BackendOptions = {},
	clientAddress?: string
): Promise<Response> {
	let response: Response;
	try {
		response = await backendFetch(path, options, clientAddress);
	} catch (err) {
		console.error(`proxy to ${path} failed:`, err);
		return Response.json({ error: 'Backend unreachable' }, { status: 502 });
	}
	return new Response(response.body, {
		status: response.status,
		headers: {
			'content-type': response.headers.get('content-type') ?? 'application/json',
			'cache-control': response.headers.get('cache-control') ?? 'no-store'
		}
	});
}
