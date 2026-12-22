/**
 * Everything published about a country in a form that can be compared: the parts of the
 * power index and the single figures, each with where a country stands among all others.
 * Pure, unit-tested in `tests/frontend/intelFigures.test.ts`.
 */
import { COUNTRY_FACTS, FACT_META, formatFact, type FactKey } from './facts.js';
import { valuesOf, write } from './measures.js';
import { POWER_DATA, POWER_WEIGHTS, powerIndex, type PowerPillar } from './power.js';

/** The first country and up to this many to compare it with. */
export const MOST_COMPARED = 3;

const DEFENCE = ['spend', 'burden', 'forces', 'exports'] as const;
type Defence = (typeof DEFENCE)[number];
export type FigureId = Defence | FactKey;

/** Few countries are far ahead in these, so their scale is compressed (square root). */
const STEEP: readonly FigureId[] = ['spend', 'forces', 'exports', 'population', 'gdpPerCapita'];

export interface Mark {
	code: string;
	value: number;
	/** 0 at the left end of the scale, 1 at the right. */
	at: number;
}
export interface Line<Id extends string = string> {
	id: Id;
	/** The compared countries in their order; null where a figure is missing. */
	marks: (Mark | null)[];
	/** All countries with this figure. */
	all: Mark[];
	/** Place of the first country, counted from the highest value. */
	place: number | null;
}

const isFact = (id: FigureId): id is FactKey => id in FACT_META;

/** World Bank keys by country, so that each figure is collected only once. */
function tableOf(id: FigureId): Map<string, number> {
	if (!isFact(id)) return valuesOf(id, []);
	return new Map(
		Object.entries(COUNTRY_FACTS).flatMap(([code, facts]) =>
			facts[id] ? [[code, facts[id].value] as const] : []
		)
	);
}

function lineOf<Id extends string>(
	id: Id,
	table: Map<string, number>,
	codes: readonly string[],
	scale: (value: number) => number
): Line<Id> {
	const all = [...table].map(([code, value]) => ({ code, value, at: scale(value) }));
	const marks = codes.map((code) => all.find((mark) => mark.code === code) ?? null);
	const own = marks[0];
	return {
		id,
		marks,
		all,
		place: own ? 1 + all.filter(({ value }) => value > own.value).length : null
	};
}

const known = ({ marks }: Line) => marks.some(Boolean);

/** Parts of the power index, the heaviest first, on a scale from 0 to 100. */
export function pillarLines(codes: readonly string[]): Line<PowerPillar>[] {
	const pillars = new Map(Object.keys(POWER_DATA).map((code) => [code, powerIndex(code)!.pillars]));
	return (Object.entries(POWER_WEIGHTS) as [PowerPillar, number][])
		.sort((a, b) => b[1] - a[1])
		.map(([id]) => {
			const table = new Map(
				[...pillars].flatMap(([code, scores]) => {
					const score = scores[id];
					return score === undefined ? [] : [[code, score] as const];
				})
			);
			return lineOf(id, table, codes, (value) => value / 100);
		})
		.filter(known);
}

/** Single figures, each on a scale from the lowest to the highest country. */
export function figureLines(codes: readonly string[]): Line<FigureId>[] {
	return ([...DEFENCE, ...Object.keys(FACT_META)] as FigureId[])
		.map((id) => {
			const table = tableOf(id);
			const values = [...table.values()];
			const bend = (value: number) => (STEEP.includes(id) ? Math.sqrt(Math.max(0, value)) : value);
			const [low, high] = [bend(Math.min(...values)), bend(Math.max(...values))];
			return lineOf(id, table, codes, (value) =>
				high > low ? (bend(value) - low) / (high - low) : 0.5
			);
		})
		.filter(known);
}

/** The reference year of a World Bank figure. */
export const yearOf = (id: FigureId, code: string): string | null =>
	isFact(id) ? (COUNTRY_FACTS[code]?.[id]?.year ?? null) : null;

export const writeFigure = (id: FigureId, value: number, locale: string): string =>
	isFact(id) ? formatFact(value, FACT_META[id].format, locale) : write(id, value, locale);

/** Countries with anything to compare. */
export const COMPARABLE = [...new Set([...Object.keys(POWER_DATA), ...Object.keys(COUNTRY_FACTS)])];

/** Codes from an address: known, not the country itself, each once, not too many. */
export function withOf(value: string | null, own: string): string[] {
	const codes = (value ?? '').toUpperCase().split(',');
	return [...new Set(codes)]
		.filter((code) => code !== own && COMPARABLE.includes(code))
		.slice(0, MOST_COMPARED);
}
