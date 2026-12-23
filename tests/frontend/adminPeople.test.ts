/** The rules behind the lists of the admin console: finding, narrowing and sorting. */
import { describe, expect, test } from 'bun:test';
import {
	directionOf,
	inOrder,
	readOrder,
	turned,
	type Columns
} from '../../frontend/src/lib/admin/order.js';
import {
	covers,
	initials,
	matches,
	PERSON_COLUMNS,
	personName,
	search,
	visited,
	type Person
} from '../../frontend/src/lib/admin/people.js';

const NOW = Date.UTC(2026, 11, 20, 12);
const DAY = 86_400_000;

const person = (part: Partial<Person> = {}): Person => ({
	uid: 4711,
	label: 'Ada Beispiel',
	subject: 'email:ada@example.org',
	name: 'Ada Beispiel',
	firstName: '',
	username: null,
	email: 'ada@example.org',
	telegramId: null,
	role: 'free',
	formerRole: null,
	events: 3,
	firstAt: NOW - 40 * DAY,
	lastAt: NOW - 2 * DAY,
	...part
});

describe('finding people', () => {
	test('one piece of text in one field is enough, whatever its case', () => {
		const ada = person({ username: 'ada_demo' });
		for (const query of ['', '  ', '471', 'ADA@', 'email:ada', 'beispiel', 'a_demo'])
			expect(matches(ada, query)).toBe(true);
		// The backend looks for the whole text too, not for each word.
		expect(matches(ada, 'beispiel ada')).toBe(false);
		expect(matches(ada, 'olena')).toBe(false);
	});

	test('the answer of the backend is not filtered again', () => {
		// Found by a field that is not part of the row.
		const rows = [person()];
		expect(search({ rows, query: 'nickname', cut: false }, ' Nickname ')).toEqual(rows);
		expect(search({ rows, query: 'nick', cut: false }, 'nickname')).toEqual([]);
	});

	test('loaded rows only answer a search when nobody else can match', () => {
		const all = { rows: [], query: '', cut: false };
		expect(covers(all, 'ada')).toBe(true);
		expect(covers({ ...all, cut: true }, 'ada')).toBe(false);
		expect(covers({ ...all, cut: true }, '')).toBe(true);
		// "ad" holds everybody "ada" finds, but not everybody "olena" finds.
		expect(covers({ ...all, query: 'ad' }, 'Ada')).toBe(true);
		expect(covers({ ...all, query: 'ad' }, 'olena')).toBe(false);
		expect(covers({ ...all, query: 'ad' }, '')).toBe(false);
	});

	test('tells apart who is new, active and gone', () => {
		const here = person({ lastAt: NOW - DAY / 2, firstAt: NOW - 3 * DAY });
		const gone = person({ lastAt: NOW - 30 * DAY });
		expect(visited(here, 'any', NOW)).toBe(true);
		expect(visited(here, 'day', NOW)).toBe(true);
		expect(visited(here, 'new', NOW)).toBe(true);
		expect(visited(person(), 'day', NOW)).toBe(false);
		expect(visited(person(), 'week', NOW)).toBe(true);
		expect(visited(person(), 'new', NOW)).toBe(false);
		expect(visited(person(), 'quiet', NOW)).toBe(false);
		expect(visited(gone, 'quiet', NOW)).toBe(true);
	});

	test('names and initials fall back step by step', () => {
		expect(personName(person())).toBe('Ada Beispiel');
		expect(personName(person({ name: null, firstName: 'Ada' }))).toBe('Ada');
		expect(personName(person({ name: null, label: '#4711' }))).toBe('#4711');
		expect(initials('Ada Beispiel')).toBe('AB');
		expect(initials('Maximiliane-Alexandra von Musterhausen')).toBe('MM');
		expect(initials('ада')).toBe('А');
		expect(initials('probe.person@example.org')).toBe('PP');
		// A number stands in for a name that is not known.
		expect(initials('#4711')).toBe('#');
		expect(initials('***')).toBe('#');
	});
});

describe('the order of a table', () => {
	const rows = [
		person({ uid: 1, name: 'Zoé', events: 5 }),
		person({ uid: 2, name: 'ada', events: 5 }),
		person({ uid: 3, name: 'Probe 10', events: 90 }),
		person({ uid: 4, name: 'Probe 9', events: 1 })
	];
	const uids = (order: string) => inOrder(rows, order, PERSON_COLUMNS, 'en').map(({ uid }) => uid);

	test('numbers start with the most, names with A', () => {
		expect(uids('events')).toEqual([3, 1, 2, 4]);
		expect(uids('-events')).toEqual([4, 1, 2, 3]);
		expect(uids('name')).toEqual([2, 4, 3, 1]);
		expect(uids('unknown')).toEqual([1, 2, 3, 4]);
	});

	test('a second click turns the order round', () => {
		expect(turned('events', 'events')).toBe('-events');
		expect(turned('-events', 'events')).toBe('events');
		expect(turned('events', 'name')).toBe('name');
		expect(directionOf('events', 'events', 'descending')).toBe('descending');
		expect(directionOf('-events', 'events', 'descending')).toBe('ascending');
		expect(directionOf('-name', 'name', 'ascending')).toBe('descending');
		expect(directionOf('name', 'events', 'descending')).toBeUndefined();
	});

	test('rows without a value stay at the end', () => {
		const columns: Columns<{ id: string; at: number | null }> = {
			at: { value: ({ at }) => at, first: 'descending' }
		};
		const list = [
			{ id: 'never', at: null },
			{ id: 'old', at: 1 },
			{ id: 'new', at: 2 }
		];
		const ids = (order: string) => inOrder(list, order, columns, 'en').map(({ id }) => id);
		expect(ids('at')).toEqual(['new', 'old', 'never']);
		expect(ids('-at')).toEqual(['old', 'new', 'never']);
	});

	test('an address can only name columns that exist', () => {
		expect(readOrder('-events', PERSON_COLUMNS, 'seen')).toBe('-events');
		expect(readOrder('constructor', PERSON_COLUMNS, 'seen')).toBe('seen');
		expect(readOrder(null, PERSON_COLUMNS, 'seen')).toBe('seen');
	});
});
