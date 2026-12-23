/** The counting rules of the statistics page. Pure, so the page and the tests share them. */
import { bucketStart } from '../engagement.js';

export const HOUR = 3_600;
export const DAY = 86_400;

/** What was posted in one hour or day, from its first second on (unix time, UTC). */
export interface Slot {
	at: number;
	posts: number;
	forwards: number;
}

/** The hours or days of a window that ends before `end`; those without posts are filled in. */
export function slotsOf(
	rows: readonly Slot[],
	end: number,
	count: number,
	size: typeof HOUR | typeof DAY
): Slot[] {
	const known = new Map(rows.map((row) => [row.at, row]));
	return Array.from({ length: Math.max(0, count) }, (_, i) => {
		const at = end - (count - i) * size;
		return known.get(at) ?? { at, posts: 0, forwards: 0 };
	});
}

export type Bucket = 'hour' | 'day' | 'week' | 'month';

/** What one column of the chart holds, so that every column stays wide enough to point at. */
export function bucketFor(slots: number, hourly: boolean): Bucket {
	if (hourly) return 'hour';
	return slots <= 92 ? 'day' : slots <= 550 ? 'week' : 'month';
}

/** One column of the chart. Weeks at the edges are rarely whole and months differ in length,
 *  so the height is always the average of a day. */
export interface Column extends Slot {
	/** Position of its first hour or day in the window, and how many it holds. */
	from: number;
	length: number;
}

export function columnsOf(slots: readonly Slot[], bucket: Bucket): Column[] {
	const columns: Column[] = [];
	let open = NaN;
	slots.forEach((slot, from) => {
		const start = bucket === 'hour' || bucket === 'day' ? slot.at : bucketStart(slot.at, bucket);
		if (start !== open) {
			open = start;
			columns.push({ at: slot.at, posts: 0, forwards: 0, from, length: 0 });
		}
		const column = columns[columns.length - 1];
		column.posts += slot.posts;
		column.forwards += slot.forwards;
		column.length += 1;
	});
	return columns;
}

/** Where the followed channels are, as the overview counts them. */
export interface Coverage {
	regions: { region: string; sources: number; posts: number; active: number; weeks: number[] }[];
	languages: { language: string; sources: number }[];
	/** The category is empty for channels without one. */
	categories: { category: string; sources: number }[];
	sources: { active: number; official: number };
}

/** A channel the sources pass on although Newsmix does not follow it. */
export interface Outsider {
	channelId: number;
	username: string | null;
	title: string;
	forwards: number;
	mentions: number;
	sources: number;
}

/** Ends of a scale whose half is a round number too. */
const ROUND = [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10];

/** The end of a scale: the next round number, close enough to use most of the height. */
export function roofOf(value: number): number {
	if (!(value > 0)) return 1;
	const power = 10 ** Math.floor(Math.log10(value));
	return ROUND.find((step) => step * power >= value * (1 - 1e-9))! * power;
}

const sum = (slots: readonly Slot[]) => slots.reduce((total, slot) => total + slot.posts, 0);
/** A day without a single post among hundreds of channels is a gap in the collection. */
const recorded = (slots: readonly Slot[]) => slots.filter((slot) => slot.posts > 0);
/** Share of the days that must be recorded before two stretches of time are compared. */
const COMPLETE = 0.9;

/** Average of the recorded days; hours may well be silent, so they all count. */
export function meanOf(slots: readonly Slot[], hourly = false): number {
	const counted = hourly ? slots : recorded(slots);
	return counted.length ? sum(counted) / counted.length : 0;
}

/** `value` against `usual`, e.g. 0.2 for a fifth more. */
export const against = (value: number, usual: number): number | null =>
	usual > 0 ? value / usual - 1 : null;

/** The time right before a window: posts of an average day and the share of forwards. */
export interface Before {
	mean: number;
	forwardShare: number;
}

/**
 * The same number of days before the window. Null when either of the two is not recorded
 * well enough: a comparison with a gap in the collection would say something wrong.
 */
export function periodBefore(rows: readonly Slot[], today: number, days: number): Before | null {
	const within = (from: number, to: number) =>
		recorded(rows).filter((row) => row.at >= from && row.at < to);
	const start = today - days * DAY;
	const before = within(start - days * DAY, start);
	if (Math.min(before.length, within(start, today).length) < days * COMPLETE) return null;
	const posts = sum(before);
	return {
		mean: posts / before.length,
		forwardShare: before.reduce((total, row) => total + row.forwards, 0) / posts
	};
}

export type FactId = 'week' | 'peak' | 'low' | 'rhythm' | 'forwards';

/** Something worth knowing about a window, and where in the chart it can be seen. */
export interface Fact {
	id: FactId;
	/** The hours or days it is about, as positions in the window. */
	slots: number[];
	/** The posts it is about; per day where it is about several days of the week. */
	value: number;
	/** Against the average, or for the last week against the one before. */
	change: number | null;
}

/** From how far off the average a weekday is worth a word. */
const RHYTHM = 0.1;

export function factsOf(slots: readonly Slot[], hourly: boolean): Fact[] {
	const mean = meanOf(slots, hourly);
	if (!mean) return [];
	const facts: Fact[] = [];
	const positions = slots.map((_, i) => i);

	if (!hourly && slots.length >= 14) {
		const [last, before] = [slots.slice(-7), slots.slice(-14, -7)];
		if (recorded(last).length === 7 && recorded(before).length === 7) {
			facts.push({
				id: 'week',
				slots: positions.slice(-7),
				value: sum(last),
				change: against(sum(last), sum(before))
			});
		}
	}

	const peak = positions.reduce((best, i) => (slots[i].posts > slots[best].posts ? i : best), 0);
	facts.push({
		id: 'peak',
		slots: [peak],
		value: slots[peak].posts,
		change: against(slots[peak].posts, mean)
	});

	if (hourly) {
		const low = positions.reduce((best, i) => (slots[i].posts < slots[best].posts ? i : best), 0);
		facts.push({
			id: 'low',
			slots: [low],
			value: slots[low].posts,
			change: against(slots[low].posts, mean)
		});
	} else if (slots.length >= 21) {
		const odd = Array.from({ length: 7 }, (_, offset) => positions.filter((i) => i % 7 === offset))
			.map((days) => ({ days, mean: meanOf(days.map((i) => slots[i])) }))
			.filter(({ days }) => recorded(days.map((i) => slots[i])).length >= 3)
			.map((day) => ({ ...day, change: day.mean / mean - 1 }))
			.reduce<{ days: number[]; mean: number; change: number } | null>(
				(best, day) => (best && Math.abs(best.change) >= Math.abs(day.change) ? best : day),
				null
			);
		if (odd && Math.abs(odd.change) >= RHYTHM) {
			facts.push({ id: 'rhythm', slots: odd.days, value: odd.mean, change: odd.change });
		}
	}

	const forwards = slots.reduce((total, slot) => total + slot.forwards, 0);
	if (forwards) facts.push({ id: 'forwards', slots: [], value: forwards, change: null });
	return facts;
}

/** Below this many posts a week a change says little; the country pages use the same limit. */
const FEW = 20;

/** The last of some weeks against the average of the others. */
export function weekChange(weeks: readonly number[]): number | null {
	const before = weeks.slice(0, -1);
	if (!before.length) return null;
	const usual = before.reduce((total, week) => total + week, 0) / before.length;
	return usual >= FEW ? against(weeks[weeks.length - 1], usual) : null;
}

/** One channel in the plot of size and reach. */
export interface Dot {
	channelId: number;
	name: string;
	username: string | null;
	bias: string | null;
	subscribers: number;
	/** The chosen rate in percent. */
	value: number;
}

export type Rate = 'err' | 'err24' | 'er';

type Rated = Omit<Dot, 'subscribers' | 'value'> & { subscribers: number | null } & Record<
		Rate,
		number | null
	>;

/** Channels with both figures, from the smallest to the largest audience. */
export function dotsOf(rows: readonly Rated[], rate: Rate): Dot[] {
	return rows
		.flatMap((row) =>
			row.subscribers && row[rate] !== null
				? [
						{
							channelId: row.channelId,
							name: row.name,
							username: row.username,
							bias: row.bias,
							subscribers: row.subscribers,
							value: row[rate]
						}
					]
				: []
		)
		.sort((a, b) => a.subscribers - b.subscribers || b.value - a.value);
}

/** Channels of about the same size, and the rate the middle one of them has. */
export interface Quarter {
	from: number;
	to: number;
	channels: number;
	median: number;
}

export function median(values: readonly number[]): number {
	const sorted = values.toSorted((a, b) => a - b);
	const half = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** Four groups with the same number of channels; none when each would hold only a few. */
export function quartersOf(dots: readonly Dot[]): Quarter[] {
	if (dots.length < 20) return [];
	return Array.from({ length: 4 }, (_, i) => {
		const group = dots.slice(
			Math.round((i * dots.length) / 4),
			Math.round(((i + 1) * dots.length) / 4)
		);
		return {
			from: group[0].subscribers,
			to: group[group.length - 1].subscribers,
			channels: group.length,
			median: median(group.map((dot) => dot.value))
		};
	});
}

/** Whether small or large channels do better, by the middle of the outer quarters. */
export function sizeMatters(quarters: readonly Quarter[]): 'small' | 'large' | 'even' | null {
	if (quarters.length < 2) return null;
	const small = quarters[0].median;
	const large = quarters[quarters.length - 1].median;
	return small >= large * 1.25 ? 'small' : large >= small * 1.25 ? 'large' : 'even';
}

/** Top of the scale. A few extreme values do not press everything else to the ground: they
 *  are drawn at the upper edge instead. */
export function ceilingOf(values: readonly number[]): number {
	if (!values.length) return 1;
	const sorted = values.toSorted((a, b) => a - b);
	const most = sorted[sorted.length - 1];
	const usual = sorted[Math.floor((sorted.length - 1) * 0.96)];
	return roofOf(most > usual * 1.6 ? usual * 1.1 : most);
}

/** Powers of ten between the smallest and the largest audience. */
export function decades(least: number, most: number): number[] {
	const ticks: number[] = [];
	for (let tick = 10; tick <= most; tick *= 10) if (tick >= least) ticks.push(tick);
	return ticks;
}

/** One of our channels over the last weeks. */
export interface Line {
	username: string;
	/** Subscribers per day of the common axis; null before its first reading. */
	counts: (number | null)[];
	/** The same against its first reading, in percent. */
	growth: (number | null)[];
	last: number;
	change: number;
	percent: number;
	perDay: number;
}

export interface Growth {
	/** Days with a reading of at least one channel. */
	days: number[];
	lines: Line[];
	/** The common scale of all lines, in percent. */
	low: number;
	high: number;
}

/** Subscribers of several channels on one time axis and one scale, so they can be compared. */
export function growthOf(
	readings: Record<string, readonly (readonly [number, number])[]>,
	usernames: readonly string[]
): Growth {
	const own = usernames.filter((username) => (readings[username]?.length ?? 0) > 0);
	const days = [
		...new Set(own.flatMap((username) => readings[username].map(([at]) => Math.floor(at / DAY))))
	].sort((a, b) => a - b);
	const lines = own.map((username): Line => {
		const byDay = new Map(readings[username].map(([at, count]) => [Math.floor(at / DAY), count]));
		let known: number | null = null;
		const counts = days.map((day) => (known = byDay.get(day) ?? known));
		const start = counts.findIndex((count) => count !== null);
		const first = counts[start]!;
		const last = counts[counts.length - 1]!;
		const length = days[days.length - 1] - days[start];
		return {
			username,
			counts,
			growth: counts.map((count) => (count === null || !first ? null : (count / first - 1) * 100)),
			last,
			change: last - first,
			percent: first ? (last / first - 1) * 100 : 0,
			perDay: length ? (last - first) / length : 0
		};
	});
	const all = lines.flatMap((line) => line.growth.filter((value) => value !== null));
	return {
		days: days.map((day) => day * DAY),
		lines,
		low: Math.min(0, ...all),
		high: Math.max(0, ...all)
	};
}
