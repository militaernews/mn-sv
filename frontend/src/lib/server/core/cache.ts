/** A small in-memory cache for server loads that read slow or flaky upstreams.
 *
 * - Concurrent callers share one in-flight request instead of stampeding.
 * - A fresh value is served until `ttlMs` passes.
 * - With `swr`, an expired value is served at once and refreshed in the
 *   background, so no request waits for the refresh.
 * - When a refresh fails, the last good value keeps being served (stale-if-error)
 *   for up to `staleMs`, so an upstream outage degrades the page instead of
 *   breaking it. The failure is logged once by the caller's own error handling.
 *
 * The cache lives per server instance; on serverless it survives warm invocations.
 */

interface Entry<T> {
	value?: T;
	at: number;
	pending?: Promise<T>;
}

import { log } from './errorLog.js';

const entries = new Map<string, Entry<unknown>>();
const MAX_ENTRIES = 200;

export interface CacheOptions {
	/** How long a value counts as fresh. */
	ttlMs: number;
	/** How long a stale value may still be served when a refresh fails. Default: 24 h. */
	staleMs?: number;
	/** Serve an expired value immediately and refresh it in the background. */
	swr?: boolean;
}

export async function cached<T>(
	key: string,
	{ ttlMs, staleMs = 86_400_000, swr = false }: CacheOptions,
	load: () => Promise<T>
): Promise<T> {
	const entry = entries.get(key) as Entry<T> | undefined;
	const age = entry && 'value' in entry ? Date.now() - entry.at : Infinity;
	if (entry && 'value' in entry && age < ttlMs) {
		log('debug', 'cache', `hit ${key}`);
		return entry.value as T;
	}
	// A stale value is good enough to answer with while one refresh runs.
	if (swr && entry && 'value' in entry && age < staleMs) {
		if (!entry.pending) {
			log('debug', 'cache', `stale ${key}, refreshing`);
			// Nobody waits for this one: failures keep the old value and are dropped.
			refresh(key, load, staleMs).catch(() => {});
		}
		return entry.value as T;
	}
	if (entry?.pending) return entry.pending;
	log('debug', 'cache', `miss ${key}`);
	return refresh(key, load, staleMs);
}

/** Run `load`, keep its result, and fall back to the previous value on failure. */
function refresh<T>(key: string, load: () => Promise<T>, staleMs: number): Promise<T> {
	const pending = load()
		.then((value) => {
			entries.set(key, { value, at: Date.now() });
			// Keep the map bounded: drop the oldest entries past the cap.
			while (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!);
			return value;
		})
		.catch((error: unknown) => {
			const old = entries.get(key) as Entry<T> | undefined;
			if (old && 'value' in old && Date.now() - old.at < staleMs) {
				entries.set(key, { value: old.value, at: old.at });
				log('warn', 'cache', `serving stale ${key}`, () => ({
					ageMs: Date.now() - old.at,
					error: error instanceof Error ? error.message : String(error)
				}));
				return old.value as T;
			}
			entries.delete(key);
			throw error;
		});
	entries.set(key, { ...(entries.get(key) ?? { at: 0 }), pending });
	return pending;
}

/** Drop one key, or everything when no key is given (tests, admin actions). */
export function invalidate(key?: string): void {
	if (key) entries.delete(key);
	else entries.clear();
}

/** Cache-Control for public pages whose data may be a few minutes old. */
export const publicCache = (seconds: number) => ({
	'cache-control': `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds * 24}`
});
