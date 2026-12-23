/** Compares a period of the telemetry with the one before it. Pure and testable. */

/** The backend reads at most this many events per question, the newest first. */
export const EVENT_CAP = 5000;

interface Period {
	total: number;
	series: { date: string; count: number; users: number }[];
	byKind: [string, number][];
}

export interface PeriodBefore {
	events: number;
	/** Active users per day, on average. */
	usersPerDay: number;
	/** Events of each kind; a kind that did not occur is missing. */
	byKind: Record<string, number>;
}

/**
 * The period before the current one, from a second read that covers both. Null when the
 * comparison would not be fair: the longer read reached the backend's limit, so its older
 * days are cut off, or it does not cover twice the days.
 */
export function periodBefore(current: Period, both: Period, days: number): PeriodBefore | null {
	if (both.total >= EVENT_CAP || both.series.length < days * 2) return null;
	const before = both.series.slice(-days * 2, -days);
	const now = new Map(current.byKind);
	return {
		events: before.reduce((sum, day) => sum + day.count, 0),
		usersPerDay: before.reduce((sum, day) => sum + day.users, 0) / days,
		byKind: Object.fromEntries(
			both.byKind
				.map(([kind, count]) => [kind, Math.max(0, count - (now.get(kind) ?? 0))] as const)
				.filter(([, count]) => count > 0)
		)
	};
}

/** Change in percent, or null when there was nothing before to compare with. */
export function change(now: number, before: number | null | undefined): number | null {
	if (!before) return null;
	return Math.round(((now - before) / before) * 100);
}

/** Mean per day over the days that are over: today would pull it down all morning. */
export function meanOfWholeDays(
	series: { date: string; count: number }[],
	today: string
): number | null {
	const whole = series.filter(({ date }) => date < today);
	if (!whole.length) return null;
	return whole.reduce((sum, { count }) => sum + count, 0) / whole.length;
}

/** A round number at or above the largest value, so an axis has a readable top. */
export function axisTop(most: number): number {
	if (most <= 1) return 1;
	const size = 10 ** Math.floor(Math.log10(most));
	const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((step) => step * size);
	return steps.find((step) => step >= most && Number.isInteger(step)) ?? most;
}
