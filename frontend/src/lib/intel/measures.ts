/**
 * What the map can show: figures Newsmix collects, and published figures about the countries.
 * Values by ISO code, their classes for the shades, and how they are written. Pure, unit-tested
 * in `tests/frontend/intelMeasures.test.ts`.
 */
import { COUNTRY_FACTS } from './facts.js';
import { POWER_DATA, powerIndex } from './power.js';

/** What the overview knows about one country. */
export interface RegionRow {
	region: string;
	sources: number;
	/** Posts of the last four weeks, and how many sources wrote them. */
	posts: number;
	active: number;
	/** Posts per week, oldest first. */
	weeks: number[];
	headlines: { text: string; at: number; channel: string }[];
}

export const COLLECTED = ['sources', 'posts', 'change'] as const;
export const PUBLISHED = ['power', 'spend', 'burden', 'forces', 'exports', 'wealth'] as const;
export const MEASURES = [...COLLECTED, ...PUBLISHED] as const;
export type MeasureId = (typeof MEASURES)[number];

/** Below this many posts a week a change says little. */
export const QUIET = 20;

/** The last seven days against the average of the weeks before, e.g. 0.2 for a fifth more. */
export function change(weeks: number[]): number | null {
	const last = weeks.at(-1);
	const before = weeks.slice(0, -1);
	if (last === undefined || !before.length) return null;
	const usual = before.reduce((sum, week) => sum + week, 0) / before.length;
	return usual >= QUIET ? last / usual - 1 : null;
}

export function valuesOf(id: MeasureId, regions: RegionRow[]): Map<string, number> {
	const out = new Map<string, number>();
	const put = (code: string, value: number | null | undefined) => {
		if (value !== null && value !== undefined && Number.isFinite(value)) out.set(code, value);
	};
	if (id === 'sources' || id === 'posts') {
		for (const row of regions) if (row[id] > 0) put(row.region, row[id]);
	} else if (id === 'change') {
		for (const row of regions) put(row.region, change(row.weeks));
	} else if (id === 'wealth') {
		for (const [code, facts] of Object.entries(COUNTRY_FACTS)) put(code, facts.gdpPerCapita?.value);
	} else {
		for (const [code, figures] of Object.entries(POWER_DATA)) {
			if (id === 'power') put(code, powerIndex(code)?.score);
			else if (id === 'spend') put(code, figures.spend * 1e9);
			else if (id === 'burden') put(code, figures.spend / (figures.gdp * 1000));
			else if (id === 'forces') put(code, figures.personnel);
			else put(code, figures.exports / 100);
		}
	}
	return out;
}

/** Codes from the highest value to the lowest; equal values by name. */
export const ranked = (values: Map<string, number>, name: (code: string) => string) =>
	[...values].sort((a, b) => b[1] - a[1] || name(a[0]).localeCompare(name(b[0])));

/** Place of a country in the ranking, counted from 1. Equal values share a place. */
export function placeOf(values: Map<string, number>, code: string): number | null {
	const own = values.get(code);
	if (own === undefined) return null;
	let place = 1;
	for (const value of values.values()) if (value > own) place += 1;
	return place;
}

// ── Shades ──────────────────────────────────────────────────────────────────

/** Two leading digits, so a legend reads "120" and not "118.7". */
function round(value: number): number {
	if (!value) return 0;
	const unit = 10 ** (Math.floor(Math.log10(Math.abs(value))) - 1);
	return Number((Math.round(value / unit) * unit).toPrecision(2));
}

/**
 * Lower ends of up to five classes with about the same number of countries in each. A few
 * giants would otherwise take the whole scale and leave everyone else in one shade.
 */
export function classes(id: MeasureId, values: Iterable<number>, count = 5): number[] {
	// Around "as usual", the same for every day so that colours keep their meaning.
	if (id === 'change') return [-Infinity, -0.5, -0.15, 0.15, 0.5];
	const sorted = [...values].sort((a, b) => a - b);
	if (!sorted.length) return [];
	const out = [sorted[0]];
	for (let i = 1; i < count; i++) {
		const at = round(sorted[Math.floor((i * sorted.length) / count)]);
		if (at > out[out.length - 1] && at <= sorted[sorted.length - 1]) out.push(at);
	}
	return out;
}

/** Index of the class a value belongs to. */
export function classOf(value: number, ends: number[]): number {
	let index = 0;
	while (index + 1 < ends.length && value >= ends[index + 1]) index += 1;
	return index;
}

/** Fewer posts than usual, the other end of the scale from the site's accent colour. */
const LESS = '#dc6a2c';
export const NO_FIGURE = 'color-mix(in oklab, var(--muted) 20%, var(--card))';

/** Colour of a class: one hue from faint to full. A change has two hues that meet in grey. */
export function shade(index: number, count: number, id: MeasureId): string {
	if (id === 'change') {
		const steps = index - 2;
		if (!steps) return 'color-mix(in oklab, var(--muted) 48%, var(--card))';
		const hue = steps < 0 ? LESS : 'var(--accent)';
		return `color-mix(in oklab, ${hue} ${Math.abs(steps) === 2 ? 100 : 55}%, var(--card))`;
	}
	const strength = count < 2 ? 70 : Math.round(26 + (74 * index) / (count - 1));
	return `color-mix(in oklab, var(--accent) ${strength}%, var(--card))`;
}

// ── Writing ─────────────────────────────────────────────────────────────────

const OPTIONS: Record<MeasureId, Intl.NumberFormatOptions> = {
	sources: {},
	posts: {},
	change: { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' },
	power: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
	spend: {
		style: 'currency',
		currency: 'USD',
		currencyDisplay: 'narrowSymbol',
		notation: 'compact',
		maximumSignificantDigits: 3
	},
	burden: { style: 'percent', maximumFractionDigits: 1 },
	forces: { maximumSignificantDigits: 4 },
	exports: { style: 'percent', maximumFractionDigits: 1 },
	wealth: {
		style: 'currency',
		currency: 'USD',
		currencyDisplay: 'narrowSymbol',
		maximumFractionDigits: 0
	}
};
const writers = new Map<string, Intl.NumberFormat>();

export function write(id: MeasureId, value: number, locale: string): string {
	const key = `${locale}:${id}`;
	let writer = writers.get(key);
	if (!writer) writers.set(key, (writer = new Intl.NumberFormat(locale, OPTIONS[id])));
	return writer.format(value);
}

/** A time span in the reader's words: "12 min", "3 hr". */
export function span(seconds: number, locale: string): string {
	const minutes = Math.max(0, Math.round(seconds / 60));
	const [value, unit] =
		minutes < 60
			? [minutes, 'minute']
			: minutes < 60 * 36
				? [Math.round(minutes / 60), 'hour']
				: [Math.round(minutes / 1440), 'day'];
	return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(value);
}
