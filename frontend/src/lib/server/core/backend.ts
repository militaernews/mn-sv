/** The single HTTP client for every backend call made by the SvelteKit server.
 *
 * The data API authorises `Authorization: Bearer` against a small allowlist;
 * viz-rs authorises `x-api-key`. Sending both headers lets one client talk to
 * either service - each simply ignores the header it does not use. Everything
 * about base URLs, credentials, timeouts and proxy error handling lives here.
 */

import { log, logBackendError, logError } from './errorLog.js';

const env = process.env;

export interface BackendOptions extends RequestInit {
	/** Appended as query parameters; null, undefined and empty values are skipped. */
	query?: Record<string, unknown>;
	/** Passed to viz-rs as X-Forwarded-For so its per-client limits see the caller. */
	clientAddress?: string;
}

export const backendConfigured = () => Boolean(env.API_BASE_URL);
export const backendTokenConfigured = () => Boolean(env.BACKEND_API_KEY || env.TELEGRAM_BOT_TOKEN);

function backendUrl(path: string, query: BackendOptions['query']): URL {
	const base = env.API_BASE_URL?.replace(/\/$/, '');
	if (!base) throw new Error('API_BASE_URL is not configured');
	const url = new URL(`${base}${path}`);
	for (const [key, value] of Object.entries(query ?? {})) {
		if (value !== undefined && value !== null && value !== '')
			url.searchParams.set(key, String(value));
	}
	return url;
}

function backendHeaders(options: BackendOptions): Record<string, string> {
	const headers: Record<string, string> = {};
	new Headers(options.headers).forEach((value, key) => {
		headers[key] = value;
	});
	const token = env.BACKEND_API_KEY || env.TELEGRAM_BOT_TOKEN;
	// A caller (e.g. an MCP client) may supply its own identity pass; do not
	// overwrite it with the site's service key.
	if (token && !headers.authorization) {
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

/** An error that carries the full wire context: where the call went, what it
 * sent, how long it took and what the backend replied. */
export class BackendError extends Error {
	readonly detail: Record<string, unknown>;
	constructor(
		message: string,
		detail: {
			method: string;
			path: string;
			url: string;
			status?: number;
			responseBody?: string;
			durationMs: number;
			body?: string;
			cause?: string;
		}
	) {
		super(message);
		this.name = 'BackendError';
		this.detail = {
			...detail,
			...(detail.status ? { status: detail.status } : {}),
			...(detail.body ? { requestBody: detail.body.slice(0, 2000) } : {}),
			...(detail.responseBody ? { responseBody: detail.responseBody.slice(0, 2000) } : {})
		} as Record<string, unknown>;
		if (detail.cause) this.cause = detail.cause;
	}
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
	return fetch(backendUrl(path, query).toString(), {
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
	const url = backendUrl(path, options.query).toString();
	const method = options.method ?? 'GET';
	const started = Date.now();
	const body = typeof options.body === 'string' ? options.body : undefined;
	let response: Response;
	try {
		response = await backendFetch(path, options);
	} catch (err) {
		const error = new BackendError(`${label} ${method} ${path}: transport failed`, {
			method,
			path,
			url,
			durationMs: Date.now() - started,
			body,
			cause: err instanceof Error ? (err.stack ?? err.message) : String(err)
		});
		logBackendError(label, error);
		throw error;
	}
	const durationMs = Date.now() - started;
	if (!response.ok) {
		const text = typeof response.text === 'function' ? await response.text().catch(() => '') : '';
		const error = new BackendError(`${label} ${method} ${path}: ${response.status}`, {
			method,
			path,
			url,
			status: response.status,
			responseBody: text,
			durationMs,
			body
		});
		logBackendError(label, error);
		throw error;
	}
	log('debug', label, `${method} ${path} ${response.status}`, { durationMs });
	// No Content (e.g. a delete) has no body to parse.
	if (response.status === 204) return undefined as T;
	try {
		return (await response.json()) as T;
	} catch (err) {
		const error = new BackendError(`${label} ${method} ${path}: invalid JSON`, {
			method,
			path,
			url,
			status: response.status,
			durationMs: Date.now() - started,
			cause: err instanceof Error ? err.message : String(err)
		});
		logBackendError(label, error);
		throw error;
	}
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
		logError(`proxy ${path}`, err, {
			detail: { method: options.method ?? 'GET', path, clientAddress }
		});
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
