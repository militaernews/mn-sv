/** Where a channel stands among others, figure by figure: its place, the whole field from the
 *  highest value to the lowest, and the channels right above and below it. */
import { NEUTRAL, type VersusKey } from './compare.js';

export const STANDING_KEYS = [
	'cited',
	'citing',
	'subscribers',
	'err',
	'er',
	'perDay',
	'posts'
] as const satisfies readonly VersusKey[];
export type StandingKey = (typeof STANDING_KEYS)[number];

/** Among all channels, the ones of its country, or the ones in its language. */
export const SCOPES = ['all', 'region', 'language'] as const;
export type Scope = (typeof SCOPES)[number];

export interface Rival {
	channelId: number;
	name: string;
	flag: string | null;
	value: number;
	/** 1 is the highest value; equal values share a place. */
	place: number;
}

export interface Standing {
	key: StandingKey;
	value: number;
	place: number;
	/** Channels in the field, and how many of them have a lower value. */
	of: number;
	ahead: number;
	/** The value in the middle of the field. */
	typical: number;
	/** The field from the highest value to the lowest, thinned out to at most `COLUMNS`. */
	field: number[];
	/** Where in `field` the channel itself stands. */
	at: number;
	/** The channel between its closest rivals, highest first. */
	ladder: Rival[];
	/** The first one, unless it is on the ladder anyway. */
	leader: Rival | null;
}

export const COLUMNS = 48;
const LADDER = 5;
/** With fewer channels a place says nothing. */
const MIN_FIELD = 5;

export type Runner = Omit<Rival, 'value' | 'place'> & { value: number | null };

/** Position in the whole field that a column of the thinned-out one stands for. */
const positionOf = (column: number, of: number, columns: number) =>
	columns > 1 ? Math.round((column * (of - 1)) / (columns - 1)) : 0;

/** Where `id` stands with one figure, or null when it was not measured or hardly anyone was. */
export function standingOf(
	key: StandingKey,
	id: number,
	runners: readonly Runner[]
): Standing | null {
	const field = runners.filter(
		(runner): runner is Runner & { value: number } =>
			runner.value != null && Number.isFinite(runner.value)
	);
	const own = field.find((runner) => runner.channelId === id);
	if (!own || field.length < MIN_FIELD) return null;
	// Among equals the channel itself comes first.
	field.sort(
		(a, b) =>
			b.value - a.value || Number(b === own) - Number(a === own) || a.name.localeCompare(b.name)
	);
	const of = field.length;
	const position = field.indexOf(own);
	const rival = (runner: (typeof field)[number]): Rival => ({
		...runner,
		place: 1 + field.findIndex((other) => other.value === runner.value)
	});
	const columns = Math.min(COLUMNS, of);
	const nearest = Math.round((position * (columns - 1)) / (of - 1));
	// The two ends belong to the first and the last channel.
	const at =
		position === 0
			? 0
			: position === of - 1
				? columns - 1
				: Math.min(columns - 2, Math.max(1, nearest));
	const from = Math.min(Math.max(0, position - 2), Math.max(0, of - LADDER));
	return {
		key,
		value: own.value,
		place: rival(own).place,
		of,
		ahead: field.filter((runner) => runner.value < own.value).length,
		typical: field[Math.floor(of / 2)].value,
		field: Array.from({ length: columns }, (_, column) =>
			column === at ? own.value : field[positionOf(column, of, columns)].value
		),
		at,
		ladder: field.slice(from, from + LADDER).map(rival),
		leader: from > 0 ? rival(field[0]) : null
	};
}

/** The place a column of the field stands for. */
export const placeAt = (standing: Standing, column: number) =>
	column === standing.at
		? standing.place
		: positionOf(column, standing.of, standing.field.length) + 1;

/** Percent of the field with a lower value, never rounded up to all of it. */
export const aheadShare = ({ ahead, of }: Pick<Standing, 'ahead' | 'of'>) =>
	Math.floor((ahead / of) * 100);

export interface Highlight {
	key: StandingKey;
	scope: Scope;
	place: number;
	of: number;
	/** "Top 4 %" for a place further down; null when the place itself says it best. */
	top: number | null;
}

export type Standings = Record<Scope, Standing[]>;

/** What is special about a channel: a place on the podium or among the best tenth, in the
 *  widest field where that is true. More posts are no merit, so they are left out. */
export function highlights(standings: Standings, limit = 3): Highlight[] {
	const found: (Highlight & { share: number })[] = [];
	for (const key of STANDING_KEYS) {
		if (NEUTRAL.has(key)) continue;
		for (const scope of SCOPES) {
			const standing = standings[scope].find((entry) => entry.key === key);
			if (!standing || standing.value <= 0) continue;
			const { place, of } = standing;
			const share = place / of;
			const podium = place <= 3 && share <= 0.2;
			if (!podium && share > 0.1) continue;
			found.push({
				key,
				scope,
				place,
				of,
				top: podium ? null : Math.max(1, Math.ceil(share * 100)),
				share
			});
			break;
		}
	}
	return found
		.sort((a, b) => a.share - b.share)
		.slice(0, limit)
		.map(({ share: _, ...highlight }) => highlight);
}

export interface FieldScale {
	/** Values lie so far apart that only their order of magnitude can be drawn. */
	log: boolean;
	/** 0 at the bottom, 1 at the top. */
	y: (value: number) => number;
	/** Values to write beside the picture, highest first. */
	ticks: number[];
}

/** A round number at or just above `value`. */
function roundUp(value: number): number {
	const unit = 10 ** Math.floor(Math.log10(value));
	return [1, 2, 2.5, 5, 10].map((step) => step * unit).find((step) => step >= value) ?? value;
}

/** How high each value of a field is drawn. */
export function fieldScale({ field, typical }: Pick<Standing, 'field' | 'typical'>): FieldScale {
	const most = field[0];
	if (most <= 0) return { log: false, y: () => 0, ticks: [0] };
	const least = Math.min(...field.filter((value) => value > 0));
	if (typical > 0 && most / typical > 12 && most / least > 100) {
		const bottom = Math.floor(Math.log10(least));
		const top = Math.log10(most);
		const powers = Array.from({ length: Math.floor(top) - bottom + 1 }, (_, i) => bottom + i);
		// At most four lines; every second power is enough for a wide field.
		const step = Math.ceil(powers.length / 4);
		return {
			log: true,
			y: (value) =>
				value > 0
					? Math.min(1, Math.max(0, (Math.log10(value) - bottom) / Math.max(0.1, top - bottom)))
					: 0,
			ticks: powers
				.filter((_, i) => i % step === 0)
				.map((power) => 10 ** power)
				.reverse()
		};
	}
	const top = roundUp(most);
	return { log: false, y: (value) => Math.max(0, value) / top, ticks: [top, top / 2, 0] };
}
