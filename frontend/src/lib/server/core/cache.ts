/** A small in-memory cache for server loads that read slow or flaky upstreams.
 *
 * - Concurrent callers share one in-flight request instead of stampeding.
 * - A fresh value is served until `ttlMs` passes.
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
}

export async function cached<T>(
	key: string,
	{ ttlMs, staleMs = 86_400_000 }: CacheOptions,
	load: () => Promise<T>
): Promise<T> {
	const now = Date.now();
	const entry = entries.get(key) as Entry<T> | undefined;
	if (entry && 'value' in entry && now - entry.at < ttlMs) {
		log('debug', 'cache', `hit ${key}`);
		return entry.value as T;
	}
	if (entry?.pending) return entry.pending;
	log('debug', 'cache', `miss ${key}`);

	const pending = load()
		.then((value) => {
			if (entries.size >= MAX_ENTRIES && !entries.has(key))
				entries.delete(entries.keys().next().value!);
			entries.set(key, { value, at: Date.now() });
			return value;
		})
		.catch((error: unknown) => {
			const previous = entries.get(key) as Entry<T> | undefined;
			if (previous && 'value' in previous && Date.now() - previous.at < staleMs) {
				entries.set(key, { value: previous.value, at: previous.at });
				log('warn', 'cache', `serving stale ${key}`, () => ({
					ageMs: Date.now() - previous.at,
					error: error instanceof Error ? error.message : String(error)
				}));
				return previous.value as T;
			}
			entries.delete(key);
			throw error;
		});
	entries.set(key, { ...(entry ?? { at: 0 }), pending });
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
