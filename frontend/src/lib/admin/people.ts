/** The list of users: what a search finds, how recently somebody was here, and the order. */
import type { Columns } from './order.js';

export interface Person {
	uid: number;
	/** The best known name: name, email, Telegram id or number. */
	label: string;
	/** What a sign-in recorded, such as `email:…` or `tg:…`. */
	subject: string | null;
	name: string | null;
	firstName: string;
	username: string | null;
	email: string | null;
	telegramId: number | null;
	/** The role that counts now. */
	role: string;
	/** Admin or editor at the last visit, but no longer. */
	formerRole: string | null;
	events: number;
	firstAt: number;
	lastAt: number;
}

const DAY = 86_400_000;

/** The full name of the last sign-in, else the first name Telegram tells, else what is known. */
export const personName = (person: Pick<Person, 'name' | 'firstName' | 'label'>) =>
	person.name ?? (person.firstName || person.label);

/** The fields the backend searches too, so what is found while typing stays found. */
const searched = (person: Person) => [
	String(person.uid),
	person.subject,
	person.name,
	person.firstName,
	person.username
];

/** One piece of text in one field, whatever the case: the rule of the backend. */
export function matches(person: Person, query: string): boolean {
	const needle = query.trim().toLowerCase();
	return !needle || searched(person).some((text) => text?.toLowerCase().includes(needle));
}

export interface Loaded {
	rows: readonly Person[];
	/** The search they were loaded for. */
	query: string;
	/** There are more than were loaded. */
	cut: boolean;
}
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The loaded rows a search finds. The backend's own answer is never filtered again. */
export const search = ({ rows, query: had }: Loaded, query: string): readonly Person[] =>
	same(had, query) ? rows : rows.filter((person) => matches(person, query));

/** Whether the rows loaded for one search hold everybody the next one can find. */
export const covers = ({ query: had, cut }: Loaded, query: string): boolean =>
	same(had, query) || (!cut && query.trim().toLowerCase().includes(had.trim().toLowerCase()));

export const VISITS = ['any', 'day', 'week', 'new', 'quiet'] as const;
export type Visit = (typeof VISITS)[number];

const VISITED: Record<Visit, (person: Person, now: number) => boolean> = {
	any: () => true,
	day: (person, now) => now - person.lastAt < DAY,
	week: (person, now) => now - person.lastAt < 7 * DAY,
	new: (person, now) => now - person.firstAt < 7 * DAY,
	quiet: (person, now) => now - person.lastAt >= 30 * DAY
};
export const visited = (person: Person, visit: Visit, now: number) => VISITED[visit](person, now);

export const PERSON_COLUMNS = {
	seen: { value: (person) => person.lastAt, first: 'descending' },
	since: { value: (person) => person.firstAt, first: 'descending' },
	events: { value: (person) => person.events, first: 'descending' },
	name: { value: personName, first: 'ascending' }
} satisfies Columns<Person>;

/** One or two letters for the round picture of a person without one. */
export function initials(name: string): string {
	// A number stands in for a name that is not known.
	if (name.startsWith('#')) return '#';
	const words = name
		.replace(/@.*$/, '')
		.split(/[\s._-]+/)
		.map((word) => Array.from(word).find((char) => /[\p{L}\p{N}]/u.test(char)))
		.filter((char) => char !== undefined);
	return (words.length > 1 ? words[0] + words.at(-1) : (words[0] ?? '#')).toUpperCase();
}
