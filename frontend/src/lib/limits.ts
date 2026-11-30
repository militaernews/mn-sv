/** Daily (rolling 24 h) usage presentation helpers. Pure and unit-testable. */
export interface DailyLimit {
	used: number;
	limit: number;
	remaining: number;
	fraction: number;
	projectedFraction: number;
	resetInMs: number;
}

const DAY = 86_400_000;

/**
 * Project the remaining quota at the current usage rate until the next open
 * expires. The marker in the profile bar shows this value.
 */
export function dailyLimit(
	times: number[],
	limit: number,
	now = Date.now(),
	windowMs = DAY
): DailyLimit {
	const used = times.filter((time) => time > now - windowMs).length;
	const remaining = Math.max(0, limit - used);
	const earliest = times.length ? Math.min(...times) : null;
	const resetInMs = earliest ? Math.max(0, earliest + windowMs - now) : windowMs;
	const elapsed = earliest ? Math.max(now - earliest, 3_600_000) : windowMs;
	const rate = used / elapsed;
	const projected = Math.max(0, remaining - rate * resetInMs);
	return {
		used,
		limit,
		remaining,
		fraction: limit > 0 ? Math.min(1, remaining / limit) : 0,
		projectedFraction: limit > 0 ? Math.min(1, projected / limit) : 0,
		resetInMs
	};
}

/** Compact countdown like the one in the limits bar: `1d 9h` or `12m`. */
export function formatDuration(ms: number): string {
	if (!Number.isFinite(ms)) return '0m';
	const minutes = Math.max(0, Math.ceil(ms / 60_000));
	const days = Math.floor(minutes / 1440);
	const hours = Math.floor((minutes % 1440) / 60);
	const rest = minutes % 60;
	if (days) return `${days}d ${hours}h`;
	if (hours) return `${hours}h ${rest}m`;
	return `${rest}m`;
}
