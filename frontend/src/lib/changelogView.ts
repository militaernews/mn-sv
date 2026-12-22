/** The changelog the way its page shows it: what fits the filters, how much that is, and
 *  which day comes next. Pure rules, so they can be tested without a browser. */
import type { Change, ChangeKind, ChangeScope } from './changelog.js';
import { fold } from './newsmix/query.js';

/** One day, its changes in display order (by area, new before fixed). */
export interface LogDay {
	date: string;
	changes: Change[];
}

export interface LogFilter {
	query?: string;
	scope?: ChangeScope | 'all';
	kind?: ChangeKind | 'all';
	/** Only days later than this one. */
	after?: string | null;
}

const words = (query: string) => fold(query).split(/\s+/).filter(Boolean);

/** What the search reads of a change: its area and its text. Kept, because typing asks for it
 *  again with every letter. */
const folded = new WeakMap<Change, string>();
function readable(change: Change): string {
	let text = folded.get(change);
	if (text === undefined) {
		text = fold(`${change.scope} ${change.text}`);
		folded.set(change, text);
	}
	return text;
}

/** Short words count only at the start of a word, or "ai" would find every "email". */
function hasWord(text: string, word: string): boolean {
	if (word.length > 2) return text.includes(word);
	for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) {
		if (at === 0 || !/[\p{L}\p{N}]/u.test(text[at - 1])) return true;
	}
	return false;
}

/** The days with only the changes that fit; days without any are left out. */
export function filterLog(days: readonly LogDay[], filter: LogFilter): LogDay[] {
	const { scope = 'all', kind = 'all', after = null } = filter;
	const needles = words(filter.query ?? '');
	const result: LogDay[] = [];
	for (const day of days) {
		if (after && day.date <= after) continue;
		const changes = day.changes.filter(
			(change) =>
				(scope === 'all' || change.scope === scope) &&
				(kind === 'all' || change.kind === kind) &&
				needles.every((word) => hasWord(readable(change), word))
		);
		if (changes.length) result.push({ date: day.date, changes });
	}
	return result;
}

export interface Tally {
	days: number;
	added: number;
	fixed: number;
	all: number;
}

export function tally(days: readonly LogDay[]): Tally {
	let added = 0;
	let fixed = 0;
	for (const day of days) {
		for (const change of day.changes) {
			if (change.kind === 'added') added++;
			else fixed++;
		}
	}
	return { days: days.length, added, fixed, all: added + fixed };
}

/** How many changes each area has, in the given days. */
export function scopeCounts(days: readonly LogDay[]): Map<ChangeScope, number> {
	const counts = new Map<ChangeScope, number>();
	for (const day of days)
		for (const { scope } of day.changes) counts.set(scope, (counts.get(scope) ?? 0) + 1);
	return counts;
}

/** The changes of a day by area, keeping their order. */
export function byScope(changes: readonly Change[]): { scope: ChangeScope; changes: Change[] }[] {
	const groups: { scope: ChangeScope; changes: Change[] }[] = [];
	for (const change of changes) {
		const last = groups.at(-1);
		if (last?.scope === change.scope) last.changes.push(change);
		else groups.push({ scope: change.scope, changes: [change] });
	}
	return groups;
}

/** The day itself, or the next earlier one when nothing changed on it. Dates are newest first;
 *  a day before the first entry leads to the first entry. */
export function closestDay(dates: readonly string[], wanted: string): string | undefined {
	return dates.find((date) => date <= wanted) ?? dates.at(-1);
}

/** Where a slider over all days may stop: only on days that have something to show. Coming
 *  from `from`, it goes on in the same direction and stays put when there is nothing left. */
export function stopAt(filled: readonly boolean[], from: number, to: number): number {
	const step = to < from ? -1 : 1;
	for (let i = to; i >= 0 && i < filled.length; i += step) if (filled[i]) return i;
	// Nothing further out: the last stop on the way there.
	for (let i = to; i !== from && i >= 0 && i < filled.length; i -= step) if (filled[i]) return i;
	return from;
}
