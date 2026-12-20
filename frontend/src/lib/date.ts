/** One date format for the whole site: `28 NOV 2026`, with English month names in both languages. */
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const MONTH_NAMES: Record<string, string> = {
	january: 'JAN',
	januar: 'JAN',
	february: 'FEB',
	februar: 'FEB',
	march: 'MAR',
	märz: 'MAR',
	april: 'APR',
	may: 'MAY',
	mai: 'MAY',
	june: 'JUN',
	juni: 'JUN',
	july: 'JUL',
	juli: 'JUL',
	august: 'AUG',
	september: 'SEP',
	october: 'OCT',
	oktober: 'OCT',
	november: 'NOV',
	december: 'DEC',
	dezember: 'DEC'
};

const MONTH_WORD = new RegExp(`\\b(${Object.keys(MONTH_NAMES).join('|')})\\b`, 'gi');
const DATED_MONTH = new RegExp(
	`\\b(\\d{1,2})\\.?\\s+(${Object.keys(MONTH_NAMES).join('|')})\\s+(\\d{4})\\b`,
	'gi'
);

/** Epoch numbers arrive in seconds (Telegram, Postgres bigints) and in
 * milliseconds (cookies, JavaScript); anything below 1e11 is seconds, since
 * today's epoch seconds are ~1.8e9 and milliseconds ~1.8e12. */
function asDate(value: string | number | Date): Date {
	if (value instanceof Date) return value;
	if (typeof value === 'number') return new Date(Math.abs(value) < 1e11 ? value * 1000 : value);
	return new Date(value);
}

/** Date and 24-hour time, e.g. `26 NOV 2026, 22:15`, with English months in both languages. */
export function formatDateTime(value: string | number | Date | null | undefined): string {
	// 0 is the epoch placeholder the corpus uses for "unknown", never a real date.
	if (value === null || value === undefined || value === '' || value === 0) return '';
	const day = formatDate(value);
	const text = String(value);
	const date =
		value instanceof Date || typeof value === 'number' || /^\d{4}-\d{2}-\d{2}/.test(text)
			? asDate(value)
			: new Date(NaN);
	if (Number.isNaN(date.getTime())) return day;
	const pad = (part: number) => String(part).padStart(2, '0');
	return `${day}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Like formatDate, but reads the timestamp in UTC - for day buckets that are
 * UTC-based (gift claims), which would otherwise show a day early west of Greenwich. */
export function formatDateUtc(value: number | Date | null | undefined): string {
	if (value === null || value === undefined) return '';
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	return `${String(date.getUTCDate()).padStart(2, '0')} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatDate(value: string | number | Date | null | undefined): string {
	if (value === null || value === undefined || value === '' || value === 0) return '';
	const text = String(value);
	// Only ISO timestamps and real Date objects are parsed — V8 happily turns
	// "Earlier in November 2026" into 1 November and would lose the wording.
	const date =
		value instanceof Date || typeof value === 'number' || /^\d{4}-\d{2}-\d{2}/.test(text)
			? asDate(value)
			: new Date(NaN);
	if (!Number.isNaN(date.getTime())) {
		// A bare day ("2026-12-08") is parsed as UTC midnight: read it back in UTC, or it
		// shows a day early west of Greenwich.
		const utc = /^\d{4}-\d{2}-\d{2}$/.test(text);
		const day = utc ? date.getUTCDate() : date.getDate();
		const month = utc ? date.getUTCMonth() : date.getMonth();
		const year = utc ? date.getUTCFullYear() : date.getFullYear();
		return `${String(day).padStart(2, '0')} ${MONTHS[month]} ${year}`;
	}
	// Text with a date inside keeps its wording, e.g. "Stand: 28. November 2026".
	return text
		.replace(
			DATED_MONTH,
			(_, day: string, month: string, year: string) =>
				`${day.padStart(2, '0')} ${MONTH_NAMES[month.toLowerCase()] ?? month.toUpperCase()} ${year}`
		)
		.replace(MONTH_WORD, (word) => MONTH_NAMES[word.toLowerCase()] ?? word.toUpperCase());
}
