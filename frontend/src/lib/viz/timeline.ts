/** When results were posted, as a row of equal parts that can be picked. */

export type Step = 'day' | 'month' | 'quarter' | 'year';
/** From the first moment to just before the last one. */
export interface Span {
	from: number;
	to: number;
}

const MONTHS: Record<Exclude<Step, 'day'>, number> = { month: 1, quarter: 3, year: 12 };

function startOf(at: number, step: Step): number {
	const date = new Date(at);
	const [year, month] = [date.getUTCFullYear(), date.getUTCMonth()];
	if (step === 'day') return Date.UTC(year, month, date.getUTCDate());
	return Date.UTC(year, month - (month % MONTHS[step]));
}

function after(start: number, step: Step): number {
	const date = new Date(start);
	if (step === 'day') return start + 86_400_000;
	return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + MONTHS[step]);
}

/** Splits the time between the first and the last date into equal parts without gaps, in the
 *  finest step that needs no more than `most` of them. Null when no date is known. */
export function timeline(
	times: readonly number[],
	most = 36
): { step: Step; spans: Span[] } | null {
	const dated = times.filter((at) => !Number.isNaN(at));
	if (!dated.length) return null;
	const [first, last] = [Math.min(...dated), Math.max(...dated)];
	for (const step of ['day', 'month', 'quarter', 'year'] as const) {
		const spans: Span[] = [];
		let from = startOf(first, step);
		while (from <= last && (step === 'year' || spans.length <= most)) {
			const to = after(from, step);
			spans.push({ from, to });
			from = to;
		}
		if (step === 'year' || spans.length <= most) return { step, spans };
	}
	return null;
}

export const within = (at: number, span: Span): boolean => at >= span.from && at < span.to;

/** From the start of one part to the end of another, whichever comes first. */
export const joined = (a: Span, b: Span): Span => ({
	from: Math.min(a.from, b.from),
	to: Math.max(a.to, b.to)
});

export const sameSpan = (a: Span | null, b: Span | null): boolean =>
	a?.from === b?.from && a?.to === b?.to;

const PARTS: Record<Step, Intl.DateTimeFormatOptions> = {
	day: { day: 'numeric', month: 'short', year: 'numeric' },
	month: { month: 'short', year: 'numeric' },
	quarter: { month: 'short', year: 'numeric' },
	year: { year: 'numeric' }
};

/** "Mar 2024", or "Mar – Jun 2024" for more than one part. */
export function spanText({ from, to }: Span, step: Step, locale: string): string {
	const format = new Intl.DateTimeFormat(locale, { ...PARTS[step], timeZone: 'UTC' });
	return format.formatRange(from, to - 1);
}
