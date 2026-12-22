/** Wall clocks in other time zones. Unit-tested in `tests/frontend/geoPanels.test.ts`. */
const MINUTE = 60_000;

/** The zones that matter for footage from the war, next to the reader's own. */
export const ZONES = ['UTC', 'Europe/Kyiv', 'Europe/Moscow', 'Europe/Berlin'] as const;

const parts = new Map<string, Intl.DateTimeFormat>();
function wall(time: number, zone: string): number {
	let format = parts.get(zone);
	if (!format) {
		format = new Intl.DateTimeFormat('en-US', {
			timeZone: zone,
			hourCycle: 'h23',
			year: 'numeric',
			month: 'numeric',
			day: 'numeric',
			hour: 'numeric',
			minute: 'numeric'
		});
		parts.set(zone, format);
	}
	const read = Object.fromEntries(
		format.formatToParts(time).map(({ type, value }) => [type, Number(value)])
	);
	return Date.UTC(read.year, read.month - 1, read.day, read.hour, read.minute);
}

/** The moment at which the clocks of a zone show this day and minute. */
export function fromClock(day: string, minutes: number, zone: string): number {
	const wanted = Date.parse(`${day}T00:00:00Z`) + minutes * MINUTE;
	// Twice, because the first guess may lie on the other side of a clock change.
	const guess = wanted - (wall(wanted, zone) - wanted);
	return wanted - (wall(guess, zone) - guess);
}

/** Day and minute that the clocks of a zone show at a moment. */
export function toClock(time: number, zone: string): { day: string; minutes: number } {
	const shown = new Date(wall(Math.floor(time / MINUTE) * MINUTE, zone));
	return {
		day: shown.toISOString().slice(0, 10),
		minutes: shown.getUTCHours() * 60 + shown.getUTCMinutes()
	};
}

export const clockText = (minutes: number) =>
	`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
