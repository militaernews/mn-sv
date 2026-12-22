/** Reads and writes lengths of time. Pure and testable. */

const SECONDS = { w: 604_800, d: 86_400, h: 3_600, m: 60, s: 1 } as const;
/** `1h 30m`, `2 days`, `90 min`, `3 Std.`, `2 дні`: the first letters decide. */
const UNITS: [RegExp, number][] = [
	[/^(w|wk|wks|weeks?|wochen?|тиж\p{L}*)$/iu, SECONDS.w],
	[/^(d|t|days?|tagen?|дн\p{L}*|день|діб|доб\p{L}*)$/iu, SECONDS.d],
	[/^(h|hrs?|hours?|std|stunden?|год\p{L}*)$/iu, SECONDS.h],
	[/^(m|mins?|minutes?|minuten?|хв\p{L}*)$/iu, SECONDS.m],
	[/^(s|secs?|seconds?|sek|sekunden?|с|сек\p{L}*)$/iu, SECONDS.s]
];
const PART = /(\d+(?:[.,]\d+)?)\s*(\p{L}+)\.?/gu;
const number = (text: string) => Number(text.replace(',', '.'));

/** Seconds from a bare number, a span like "1h 30m 10s" or a clock like "01:30:00". */
export function parseDuration(text: string): number | null {
	const raw = text.trim();
	if (!raw) return null;
	if (/^\d+([.,]\d+)?$/.test(raw)) return Math.round(number(raw));
	const clock = raw.match(/^(\d+):([0-5]\d)(?::([0-5]\d))?$/);
	if (clock) {
		const [, first, second, third] = clock;
		return third === undefined
			? Number(first) * 60 + Number(second)
			: Number(first) * 3600 + Number(second) * 60 + Number(third);
	}
	let total = 0;
	let found = false;
	for (const [, amount, word] of raw.matchAll(PART)) {
		const unit = UNITS.find(([pattern]) => pattern.test(word));
		if (!unit) return null;
		total += number(amount) * unit[1];
		found = true;
	}
	// Whatever is left over means the text was about something else.
	const rest = raw.replace(PART, '').replace(/\b(and|und|і|та)\b|[\s,+]/giu, '');
	return found && !rest ? Math.round(total) : null;
}

export interface Span {
	days: number;
	hours: number;
	minutes: number;
	seconds: number;
}

export function split(seconds: number): Span {
	const whole = Math.round(Math.abs(seconds));
	return {
		days: Math.floor(whole / SECONDS.d),
		hours: Math.floor((whole % SECONDS.d) / SECONDS.h),
		minutes: Math.floor((whole % SECONDS.h) / SECONDS.m),
		seconds: whole % SECONDS.m
	};
}

const two = (value: number) => String(value).padStart(2, '0');

/** `01:30:00`; more than a day keeps counting hours. */
export function clockText(seconds: number): string {
	const { days, hours, minutes, seconds: rest } = split(seconds);
	return `${two(days * 24 + hours)}:${two(minutes)}:${two(rest)}`;
}

/** "1 hour, 30 minutes" in the reader's language. */
export function spanText(
	seconds: number,
	locale: string,
	style: 'long' | 'short' | 'narrow' = 'long'
): string {
	const span = split(seconds);
	if (typeof Intl.DurationFormat === 'function') {
		const parts = Object.fromEntries(Object.entries(span).filter(([, value]) => value > 0));
		if (!Object.keys(parts).length) {
			return new Intl.DurationFormat(locale, { style, secondsDisplay: 'always' }).format({
				seconds: 0
			});
		}
		return new Intl.DurationFormat(locale, { style }).format(parts);
	}
	const { days, hours, minutes, seconds: rest } = span;
	return (
		[
			days ? `${days} d` : '',
			hours ? `${hours} h` : '',
			minutes ? `${minutes} min` : '',
			rest ? `${rest} s` : ''
		]
			.filter(Boolean)
			.join(' ') || '0 s'
	);
}
