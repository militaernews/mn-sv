/** A small in-memory limiter for abuse-prone endpoints (gift code guessing).
 *
 * It counts per server instance, so it slows a brute-force run down rather than
 * stopping a distributed one; the platform firewall is the outer line. */
export interface RateLimiter {
	/** Whether `key` may try again now; does not count the attempt. */
	allowed(key: string, now?: number): boolean;
	/** Count one (failed) attempt for `key`. */
	hit(key: string, now?: number): void;
}

export function rateLimiter(limit: number, windowMs: number, maxKeys = 10_000): RateLimiter {
	const hits = new Map<string, number[]>();
	const recent = (key: string, now: number) =>
		(hits.get(key) ?? []).filter((time) => now - time < windowMs);
	return {
		allowed(key, now = Date.now()) {
			return recent(key, now).length < limit;
		},
		hit(key, now = Date.now()) {
			const times = recent(key, now);
			times.push(now);
			hits.delete(key);
			hits.set(key, times);
			// Forget the oldest keys first so memory stays bounded.
			while (hits.size > maxKeys) hits.delete(hits.keys().next().value!);
		}
	};
}
