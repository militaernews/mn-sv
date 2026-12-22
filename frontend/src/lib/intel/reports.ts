/** The newest reports of all countries as one list, and the pace of the last weeks. Pure,
 *  unit-tested in `tests/frontend/intelReports.test.ts`. */
import type { RegionRow } from './measures.js';

export interface Report {
	/** The same for a report that is filed under several countries. */
	key: string;
	region: string;
	text: string;
	channel: string;
	at: number;
}

/** Newest first. A post can be filed under several countries, it is listed once. */
export function reportsOf(regions: RegionRow[]): Report[] {
	const seen = new Set<string>();
	return regions
		.flatMap(({ region, headlines }) =>
			headlines.map((line) => ({ ...line, region, key: `${line.at}:${line.text}` }))
		)
		.sort((a, b) => b.at - a.at)
		.filter(({ key }) => !seen.has(key) && !!seen.add(key));
}

export interface Day {
	/** Unix seconds of midnight, UTC. */
	day: number;
	posts: number;
	forwards: number;
}

const DAY = 86_400;

/** Every day of the series, with zeros where nothing was collected. */
export function wholeDays(days: Day[]): Day[] {
	if (!days.length) return [];
	const at = new Map(days.map((day) => [day.day, day]));
	const first = Math.min(...at.keys());
	const last = Math.max(...at.keys());
	return Array.from(
		{ length: Math.round((last - first) / DAY) + 1 },
		(_, i) => at.get(first + i * DAY) ?? { day: first + i * DAY, posts: 0, forwards: 0 }
	);
}

export interface Pace {
	/** Posts of the last seven whole days. */
	week: number;
	/** Against the seven days before, e.g. 0.1 for a tenth more; null without a comparison. */
	change: number | null;
	/** Average of the whole days. */
	mean: number;
	peak: Day;
}

/** Today is still running, so it counts for nothing but the picture. */
export function paceOf(days: Day[], today: number): Pace | null {
	const done = days.filter(({ day }) => day < today);
	if (!done.length) return null;
	const sum = (part: Day[]) => part.reduce((total, { posts }) => total + posts, 0);
	const week = sum(done.slice(-7));
	const before = done.slice(-14, -7);
	return {
		week,
		change: before.length === 7 && sum(before) > 0 ? week / sum(before) - 1 : null,
		mean: sum(done) / done.length,
		peak: done.reduce((most, day) => (day.posts > most.posts ? day : most))
	};
}
