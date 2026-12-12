/** The 30-day activity level of the collected sources, 0-100. */

export interface DailyRow {
	posts: number;
	forwards: number;
}

export interface Activity {
	/** 0-100: how consistently the sources post and whether the pace is rising. */
	score: number;
	posts: number;
	forwards: number;
	/** Posts per day across the window. */
	mean: number;
	/** Most posts in one day. */
	peak: number;
	/** Days with at least one post. */
	busyDays: number;
	/** The last seven days against the seven before, as a ratio (1 = level). */
	momentum: number;
}

const WEEK = 7;

export function activity(daily: DailyRow[]): Activity {
	const days = daily.length || 1;
	const posts = daily.reduce((sum, row) => sum + row.posts, 0);
	const forwards = daily.reduce((sum, row) => sum + row.forwards, 0);
	const peak = Math.max(0, ...daily.map((row) => row.posts));
	const mean = posts / days;
	const busyDays = daily.filter((row) => row.posts > 0).length;
	const last = daily.slice(-WEEK).reduce((sum, row) => sum + row.posts, 0);
	const before = daily.slice(-2 * WEEK, -WEEK).reduce((sum, row) => sum + row.posts, 0);
	const momentum = before > 0 ? last / before : last > 0 ? 2 : 1;
	// Half the score is how many days are covered, half the pace (2x the week before is full).
	const coverage = busyDays / days;
	const pace = Math.min(1, momentum / 2);
	const score = posts > 0 ? Math.round(100 * (0.6 * coverage + 0.4 * pace)) : 0;
	return { score, posts, forwards, mean, peak, busyDays, momentum };
}
