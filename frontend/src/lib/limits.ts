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
	const counted = times.filter((time) => time > now - windowMs);
	const used = counted.length;
	const remaining = Math.max(0, limit - used);
	const earliest = used ? Math.min(...counted) : null;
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

/** How long something still takes, in the reader's words: `12 days`, `2 hr 14 min`, `6 min`.
 *  From two days on only the days count. */
export function formatDuration(ms: number, locale: string): string {
	const minutes = Number.isFinite(ms) ? Math.max(1, Math.ceil(ms / 60_000)) : 1;
	const unit = (value: number, name: 'day' | 'hour' | 'minute') =>
		new Intl.NumberFormat(locale, {
			style: 'unit',
			unit: name,
			unitDisplay: name === 'day' ? 'long' : 'short'
		}).format(value);
	if (minutes >= 2 * 1440) return unit(Math.ceil(minutes / 1440), 'day');
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;
	return [hours && unit(hours, 'hour'), rest && unit(rest, 'minute')].filter(Boolean).join(' ');
}
