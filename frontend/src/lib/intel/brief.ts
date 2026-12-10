/** A country's coverage at a glance: how steadily its sources keep publishing. */

export interface BriefInput {
	/** Active sources filed under the country. */
	sources: number;
	/** Sources that posted in the last four weeks. */
	active: number;
	/** Posts in the last four weeks. */
	posts: number;
	/** Posts per week, oldest first. */
	weeks: number[];
}

export interface Brief {
	/** 0-100, higher is steadier coverage. */
	score: number;
	/** Share of sources that posted, 0..1. */
	activity: number;
	/** How evenly the weeks are filled, 0..1. */
	evenness: number;
	/** The last week against the earlier average, 0..1 (0.5 is level). */
	trend: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Scores a country's four weeks: half activity, a third evenness, a fifth trend. */
export function brief(input: BriefInput): Brief {
	const activity = input.sources > 0 ? clamp(input.active / input.sources) : 0;
	const weeks = input.weeks.filter((week) => Number.isFinite(week) && week >= 0);
	const mean = weeks.length ? weeks.reduce((sum, week) => sum + week, 0) / weeks.length : 0;
	const variance = weeks.length
		? weeks.reduce((sum, week) => sum + (week - mean) ** 2, 0) / weeks.length
		: 0;
	const spread = mean > 0 ? Math.sqrt(variance) / mean : 1;
	const evenness = mean > 0 ? clamp(1 - spread) : 0;
	const last = weeks.at(-1) ?? 0;
	const before = weeks.slice(0, -1);
	const beforeMean = before.length
		? before.reduce((sum, week) => sum + week, 0) / before.length
		: 0;
	const trend = beforeMean > 0 ? clamp(0.5 + (last - beforeMean) / (2 * beforeMean)) : 0.5;
	const score = Math.round(100 * (0.5 * activity + 0.3 * evenness + 0.2 * trend));
	return { score, activity, evenness, trend };
}

/** The score as a short level, for the label next to it. */
export function level(score: number): 'steady' | 'mixed' | 'thin' {
	return score >= 70 ? 'steady' : score >= 40 ? 'mixed' : 'thin';
}
