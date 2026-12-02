/** Shared look of line charts: the trend colour and the date labels. Pure, so the
 * charts and the tests share it. */

export type Trend = 'up' | 'down' | 'flat';

/** Growth or decline from the first to the last value shown; gaps (null) are skipped. */
export function trend(values: readonly (number | null | undefined)[]): Trend {
	const shown = values.filter((value): value is number => value != null && Number.isFinite(value));
	if (shown.length < 2) return 'flat';
	const first = shown[0];
	const last = shown[shown.length - 1];
	return last > first ? 'up' : last < first ? 'down' : 'flat';
}

/** Colour of a whole chart for its trend: green for growth, red for decline. */
export const TREND_COLOUR: Record<Trend, string> = {
	up: 'var(--color-success, #16a34a)',
	down: 'var(--color-error, #dc2626)',
	flat: 'var(--color-primary, #257de0)'
};

type When = number | string | Date;

/** Unix seconds, `YYYY-MM-DD` strings and dates as a Date. */
function toDate(when: When): Date {
	if (when instanceof Date) return when;
	if (typeof when === 'number') return new Date(when * 1000);
	return new Date(/^\d{4}-\d{2}-\d{2}$/.test(when) ? `${when}T00:00:00Z` : when);
}

/** Whether the dates shown span more than one calendar year (UTC). */
export function spansYears(dates: readonly When[]): boolean {
	const years = new Set(dates.map((when) => toDate(when).getUTCFullYear()));
	return years.size > 1;
}

/**
 * A chart date like `21 DEC`, with the year (`14 JAN 2027`) when the chart spans two
 * years. `month` drops the day for monthly buckets (`DEC`, `JAN 2027`).
 */
export function chartDate(
	when: When,
	locale: string,
	{ year = false, month = false }: { year?: boolean; month?: boolean } = {}
): string {
	const parts = new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC'
	}).formatToParts(toDate(when));
	const part = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((item) => item.type === type)?.value ?? '';
	const name = part('month').replace(/\.$/, '').toLocaleUpperCase(locale);
	return [month ? '' : part('day'), name, year ? part('year') : ''].filter(Boolean).join(' ');
}
