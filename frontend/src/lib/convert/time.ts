/** Reads points in time from text and writes them for people. Pure and testable. */
import { formatDate, formatDateUtc } from '../date.js';

export type TimeSource = 'seconds' | 'milliseconds' | 'microseconds' | 'date';

export interface Moment {
	/** Milliseconds since 1970. */
	ms: number;
	/** What the text turned out to be. */
	source: TimeSource;
	/** A written date without a time zone; it was read as UTC. */
	assumedUtc?: boolean;
}

/** Years a four-digit ISO date can show. */
const FIRST = Date.parse('0001-01-01T00:00:00Z');
const LAST = Date.parse('9999-12-31T23:59:59.999Z');
const inRange = (ms: number) => ms >= FIRST && ms <= LAST;

/** A Unix time. Today's seconds have 10 digits, milliseconds 13 and microseconds 16. */
function fromNumber(text: string): Moment | null {
	if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
	const value = Number(text);
	const size = Math.abs(value);
	const [ms, source]: [number, TimeSource] =
		size < 1e11
			? [value * 1000, 'seconds']
			: size < 1e14
				? [value, 'milliseconds']
				: [value / 1000, 'microseconds'];
	return Number.isFinite(ms) && inRange(ms) ? { ms: Math.trunc(ms), source } : null;
}

const CLOCK = String.raw`(?:[T,\s]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?(?:\s*Uhr)?)?`;
const ZONE = String.raw`(?:\s*(Z|(?:UTC|GMT)?\s*[+\-−]\d{1,2}(?::?\d{2})?|UTC|GMT))?`;
const ISO = new RegExp(`^(\\d{4})-(\\d{1,2})-(\\d{1,2})${CLOCK}${ZONE}$`, 'i');
/** `22.12.2026 04:32:11 UTC+01:00`, the way Telegram and German texts write it. */
const DOTTED = new RegExp(`^(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4})${CLOCK}${ZONE}$`, 'i');
/** `22 DEC 2026, 04:32`, the way this site writes it, also with German month names. */
const NAMED = new RegExp(`^(\\d{1,2})\\.?\\s+([a-zäé]+)\\.?,?\\s+(\\d{4})${CLOCK}${ZONE}$`, 'i');
const MONTHS = [
	['jan'],
	['feb'],
	['mar', 'mär'],
	['apr'],
	['may', 'mai'],
	['jun'],
	['jul'],
	['aug'],
	['sep'],
	['oct', 'okt'],
	['nov'],
	['dec', 'dez']
];

/** Minutes east of Greenwich; null when the text names no zone. */
function offsetOf(zone: string | undefined): number | null {
	if (!zone) return null;
	const parts = zone.replace('−', '-').match(/([+-])(\d{1,2}):?(\d{2})?$/);
	if (!parts) return 0;
	const minutes = Number(parts[2]) * 60 + Number(parts[3] ?? 0);
	return parts[1] === '-' ? -minutes : minutes;
}

function fromParts(
	year: number,
	month: number,
	day: number,
	[hour, minute, second, fraction, zone]: (string | undefined)[]
): Moment | null {
	const [h, min, s] = [hour, minute, second].map((part) => Number(part ?? 0));
	if (month < 1 || month > 12 || h > 23 || min > 59 || s > 59) return null;
	const date = new Date(0);
	date.setUTCFullYear(year, month - 1, day);
	// The 31st of June would silently become the 1st of July.
	if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
	date.setUTCHours(h, min, s, Number((fraction ?? '0').padEnd(3, '0').slice(0, 3)));
	const offset = offsetOf(zone);
	const ms = date.getTime() - (offset ?? 0) * 60_000;
	if (!inRange(ms)) return null;
	return { ms, source: 'date', ...(offset === null ? { assumedUtc: true } : {}) };
}

function fromDate(text: string): Moment | null {
	const iso = text.match(ISO);
	if (iso) return fromParts(Number(iso[1]), Number(iso[2]), Number(iso[3]), iso.slice(4));
	const dotted = text.match(DOTTED);
	if (dotted)
		return fromParts(Number(dotted[3]), Number(dotted[2]), Number(dotted[1]), dotted.slice(4));
	const named = text.match(NAMED);
	if (!named) return null;
	const word = named[2].toLowerCase();
	const month = MONTHS.findIndex((names) => names.some((name) => word.startsWith(name))) + 1;
	return fromParts(Number(named[3]), month, Number(named[1]), named.slice(4));
}

/** A Unix time in seconds, milliseconds or microseconds, or a written date. */
export function readMoment(text: string): Moment | null {
	const raw = text.trim();
	return fromNumber(raw) ?? fromDate(raw);
}

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
	['second', 60],
	['minute', 60],
	['hour', 24],
	['day', 30.44],
	['month', 12],
	['year', Infinity]
];

/** "3 hours ago" or "in 2 days", in the largest unit that fits. */
export function ago(ms: number, now: number, locale: string): string {
	const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
	let value = (ms - now) / 1000;
	for (const [unit, size] of STEPS) {
		// Rounded first: 59.7 minutes are an hour, not "60 minutes".
		if (Math.abs(Math.round(value)) < size) return format.format(Math.round(value), unit);
		value /= size;
	}
	return '';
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

/** `2026-12-22 04:32:11 UTC`, which sorts and can be read back in. */
export const utcText = (ms: number) =>
	`${new Date(ms).toISOString().slice(0, 19).replace('T', ' ')} UTC`;

const two = (value: number) => String(value).padStart(2, '0');

/** `22 DEC 2026, 04:32:11` in UTC. */
export function utcStamp(ms: number): string {
	return `${formatDateUtc(new Date(ms))}, ${new Date(ms).toISOString().slice(-13, -5)}`;
}

/** The same in the time zone of the device. */
export function localStamp(ms: number): string {
	const date = new Date(ms);
	const clock = [date.getHours(), date.getMinutes(), date.getSeconds()].map(two).join(':');
	return `${formatDate(date)}, ${clock}`;
}
