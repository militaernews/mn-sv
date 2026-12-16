/** Engagement figures of a Newsmix source (ERR, ERR24, ER), grouped by day,
 * week or month. Pure, so the page and the tests share it. */

/** Posts published on one day (UTC), as the data API sums them. */
export interface EngagementDay {
	/** Unix seconds of midnight UTC. */
	day: number;
	posts: number;
	/** Posts with a view count. */
	viewed: number;
	views: number;
	/** Reactions plus forwards. */
	interactions: number;
	/** Posts with a reading taken about 24 hours after publication. */
	sampled24: number;
	views24: number;
	subscribers: number | null;
}

/** Percentages, null when there is nothing to base them on. */
export interface EngagementFigures {
	posts: number;
	err: number | null;
	err24: number | null;
	er: number | null;
	/** Mean lifetime views per post in the window; set where the daily series is at hand. */
	viewsPerPost?: number | null;
}

export interface EngagementPoint extends EngagementFigures {
	/** Unix seconds of the first day of the bucket. */
	start: number;
	/** Days in the bucket that had posts. */
	days: number;
}

export type Grouping = 'day' | 'week' | 'month';
export type Metric = 'err' | 'err24' | 'er';

export const METRICS: Metric[] = ['err', 'err24', 'er'];

const DAY = 86_400;

/** Mean over posts of views ÷ subscribers, each day with its own audience. */
function reach(days: EngagementDay[], pick: (day: EngagementDay) => [number, number]) {
	let ratio = 0;
	let posts = 0;
	for (const day of days) {
		const [count, views] = pick(day);
		if (day.subscribers != null && day.subscribers > 0 && count > 0) {
			ratio += views / day.subscribers;
			posts += count;
		}
	}
	return posts > 0 ? (ratio / posts) * 100 : null;
}

/** ERR, ERR24 and ER over a set of days; matches the data API's own summary. */
export function figures(days: EngagementDay[]): EngagementFigures {
	const views = days.reduce((sum, day) => sum + day.views, 0);
	const interactions = days.reduce((sum, day) => sum + day.interactions, 0);
	const posts = days.reduce((sum, day) => sum + day.posts, 0);
	return {
		posts,
		err: reach(days, (day) => [day.viewed, day.views]),
		err24: reach(days, (day) => [day.sampled24, day.views24]),
		er: views > 0 ? (interactions / views) * 100 : null,
		viewsPerPost: posts > 0 ? views / posts : null
	};
}

/** Unix seconds of the start of the bucket `seconds` falls in (UTC, weeks start on Monday). */
export function bucketStart(seconds: number, grouping: Grouping): number {
	const day = Math.floor(seconds / DAY) * DAY;
	if (grouping === 'day') return day;
	const date = new Date(day * 1000);
	if (grouping === 'week') return day - ((date.getUTCDay() + 6) % 7) * DAY;
	return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 1000;
}

/** Start of the bucket after the one starting at `start`. */
function nextBucket(start: number, grouping: Grouping): number {
	if (grouping === 'day') return start + DAY;
	if (grouping === 'week') return start + 7 * DAY;
	const date = new Date(start * 1000);
	return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / 1000;
}

/** Group days into day, week or month buckets, oldest first. Buckets without
 * posts between the first and the last are kept empty, so gaps stay visible. */
export function group(days: EngagementDay[], grouping: Grouping): EngagementPoint[] {
	const buckets = new Map<number, EngagementDay[]>();
	for (const day of days) {
		const start = bucketStart(day.day, grouping);
		const list = buckets.get(start);
		if (list) list.push(day);
		else buckets.set(start, [day]);
	}
	if (!buckets.size) return [];
	const starts = [...buckets.keys()];
	const last = Math.max(...starts);
	const points: EngagementPoint[] = [];
	for (let start = Math.min(...starts); start <= last; start = nextBucket(start, grouping)) {
		const list = buckets.get(start) ?? [];
		points.push({ start, days: list.length, ...figures(list) });
	}
	return points;
}

/** Relative change from `previous` to `current` in percent; null when it cannot be told. */
export function change(current: number | null, previous: number | null): number | null {
	if (current == null || previous == null || !Number.isFinite(current) || previous <= 0) {
		return null;
	}
	return ((current - previous) / previous) * 100;
}

/** Points of a line through the values (0–`width` × 0–`height`, top is the maximum), split at gaps. */
export function linePaths(
	values: (number | null)[],
	max: number,
	width: number,
	height: number
): string[] {
	const step = values.length > 1 ? width / (values.length - 1) : 0;
	const paths: string[] = [];
	let current: string[] = [];
	values.forEach((value, i) => {
		if (value == null || !Number.isFinite(value)) {
			if (current.length) paths.push(current.join(' '));
			current = [];
			return;
		}
		const x = values.length > 1 ? i * step : width / 2;
		const y = height - (Math.max(0, value) / (max || 1)) * height;
		current.push(`${x.toFixed(2)},${y.toFixed(2)}`);
	});
	if (current.length) paths.push(current.join(' '));
	return paths;
}

/** A round upper bound for the y axis, at least 1. */
export function niceMax(value: number): number {
	if (!Number.isFinite(value) || value <= 0) return 1;
	const power = 10 ** Math.floor(Math.log10(value));
	const scaled = value / power;
	const nice = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10;
	return nice * power;
}

/** Timespans the engagement section offers, in days. The longest one is shown by week. */
export const SPANS = [7, 30, 90, 365] as const;
export type Span = (typeof SPANS)[number];

/** Unix seconds of today's midnight (UTC): the data API leaves the current day out. */
export function today(now = Date.now()): number {
	return Math.floor(now / 1000 / DAY) * DAY;
}

/** The days in the `length` days before `end` (exclusive). */
export function window(days: EngagementDay[], end: number, length: number): EngagementDay[] {
	const from = end - length * DAY;
	return days.filter((day) => day.day >= from && day.day < end);
}

/** Figures for the span ending at `end` and for the span before it, like the data API's
 * own summary. The earlier figures are empty when the series does not reach back that far. */
export function compareSpan(days: EngagementDay[], end: number, length: number) {
	return {
		current: figures(window(days, end, length)),
		previous: figures(window(days, end - length * DAY, length))
	};
}

/** Day buckets up to 90 days, weeks beyond. */
export function groupingFor(length: number): Grouping {
	return length > 90 ? 'week' : 'day';
}
