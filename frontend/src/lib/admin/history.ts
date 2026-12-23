/** What people did, day by day. */

export interface PersonEvent {
	at: number;
	/** Whose event it is, where a list holds more than one person; 0 = not signed in. */
	uid?: number;
	role: string;
	kind: string;
	target: string;
	detail: Record<string, unknown>;
}
export interface HistoryEvent extends PersonEvent {
	/** The role, where it was another one before this event. */
	newRole: string | null;
}

/** Marks the events at which the role had changed. The newest event comes first. */
export const withRoleChanges = (events: readonly PersonEvent[]): HistoryEvent[] =>
	events.map((event, index) => {
		const before = events[index + 1];
		return { ...event, newRole: before && before.role !== event.role ? event.role : null };
	});

/** The same event several times in a row, told once. */
export interface Repeated {
	/** How often. */
	times: number;
	/** When it was the first time; `at` is the last. */
	since: number;
}

/** Folds repetitions, so that somebody who opens a page ten times takes one line. The newest
 *  event comes first. */
export function foldRepeats<T extends PersonEvent>(events: readonly T[]): (T & Repeated)[] {
	const rows: (T & Repeated)[] = [];
	const same = (a: T, b: T) =>
		a.kind === b.kind &&
		a.target === b.target &&
		a.uid === b.uid &&
		a.role === b.role &&
		eventDetail(a) === eventDetail(b);
	for (const event of events) {
		const last = rows.at(-1);
		if (last && same(last, event)) {
			last.times += 1;
			last.since = event.at;
		} else rows.push({ ...event, times: 1, since: event.at });
	}
	return rows;
}

const two = (value: number) => String(value).padStart(2, '0');
/** The day of an event as `2026-12-23`, in UTC or on the clock of the device. */
export function dayOf(at: number, utc: boolean): string {
	const date = new Date(at);
	return utc
		? date.toISOString().slice(0, 10)
		: `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The events of each day, in the order they came in. */
export function byDay<T extends { at: number }>(events: readonly T[], utc: boolean) {
	const days = new Map<string, T[]>();
	for (const event of events) {
		const day = dayOf(event.at, utc);
		const list = days.get(day);
		if (list) list.push(event);
		else days.set(day, [event]);
	}
	return [...days].map(([day, list]) => ({ day, events: list }));
}

/** How often each value occurs, the most frequent first. */
export function tally(values: Iterable<string>): { value: string; count: number }[] {
	const counts = new Map<string, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts]
		.map(([value, count]) => ({ value, count }))
		.sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : 1));
}

/** What an event says beyond its name. A sign-in repeats who the person is; that is left out. */
export const eventDetail = ({ kind, detail }: Pick<PersonEvent, 'kind' | 'detail'>): string =>
	kind === 'login'
		? ''
		: Object.entries(detail ?? {})
				.filter(([, value]) => value !== null && value !== '' && typeof value !== 'object')
				.map(([key, value]) => `${key}: ${value}`)
				.join(' · ');
