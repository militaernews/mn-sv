/** The rules behind the changelog page: filters, counts and moving between days. */
import { describe, expect, test } from 'bun:test';
import type { Change } from '#lib/changelog.js';
import {
	byScope,
	closestDay,
	filterLog,
	scopeCounts,
	stopAt,
	tally,
	type LogDay
} from '#lib/changelogView.js';

const change = (scope: Change['scope'], kind: Change['kind'], text: string): Change => ({
	scope,
	kind,
	text
});
const days: LogDay[] = [
	{
		date: '2026-12-21',
		changes: [
			change('general', 'added', 'The admin overview shows names'),
			change('bots', 'fixed', 'The collector no longer forwards ads')
		]
	},
	{
		date: '2026-12-20',
		changes: [
			change('general', 'added', 'Search the changelog by e-mail address'),
			change('viz', 'fixed', 'Dates use the site format'),
			change('geo', 'added', 'AI geolocation reads a photo')
		]
	},
	{ date: '2026-11-30', changes: [change('newsmix', 'added', 'Compare two Telegram channels')] }
];

const texts = (result: LogDay[]) => result.flatMap((day) => day.changes.map((item) => item.text));

describe('filterLog', () => {
	test('without a filter nothing is left out', () => {
		expect(filterLog(days, {})).toEqual(days);
	});

	test('a day keeps only the changes that fit, and an empty day goes', () => {
		const result = filterLog(days, { kind: 'fixed' });
		expect(result.map((day) => day.date)).toEqual(['2026-12-21', '2026-12-20']);
		expect(texts(result)).toEqual([
			'The collector no longer forwards ads',
			'Dates use the site format'
		]);
	});

	test('every word has to occur, in any order', () => {
		expect(texts(filterLog(days, { query: 'channels compare' }))).toEqual([
			'Compare two Telegram channels'
		]);
		expect(filterLog(days, { query: 'channels photo' })).toEqual([]);
	});

	test('the area can be typed as well', () => {
		expect(texts(filterLog(days, { query: 'viz' }))).toEqual(['Dates use the site format']);
	});

	test('a short word counts only at the start of a word', () => {
		expect(texts(filterLog(days, { query: 'ai' }))).toEqual(['AI geolocation reads a photo']);
	});

	test('later than a day means without that day', () => {
		const result = filterLog(days, { after: '2026-12-20' });
		expect(result.map((day) => day.date)).toEqual(['2026-12-21']);
	});
});

test('tally counts days and kinds', () => {
	expect(tally(days)).toEqual({ days: 3, added: 4, fixed: 2, all: 6 });
	expect(tally([])).toEqual({ days: 0, added: 0, fixed: 0, all: 0 });
});

test('scopeCounts and byScope agree', () => {
	expect(scopeCounts(days).get('general')).toBe(2);
	expect(scopeCounts(days).get('litfass')).toBeUndefined();
	expect(byScope(days[1].changes).map((group) => [group.scope, group.changes.length])).toEqual([
		['general', 1],
		['viz', 1],
		['geo', 1]
	]);
});

describe('closestDay', () => {
	const dates = days.map((day) => day.date);
	test('finds the day itself', () => expect(closestDay(dates, '2026-12-20')).toBe('2026-12-20'));
	test('goes back to the last change before a quiet day', () =>
		expect(closestDay(dates, '2026-12-05')).toBe('2026-11-30'));
	test('ends at the first entry', () => expect(closestDay(dates, '2020-01-01')).toBe('2026-11-30'));
	test('has nothing for an empty log', () => expect(closestDay([], '2026-12-05')).toBeUndefined());
});

describe('stopAt', () => {
	const filled = [true, false, false, true, false];
	test('stops on a day that has something', () => expect(stopAt(filled, 0, 3)).toBe(3));
	test('one step goes on to the next filled day', () => {
		expect(stopAt(filled, 0, 1)).toBe(3);
		expect(stopAt(filled, 3, 2)).toBe(0);
	});
	test('takes the last stop on the way when nothing lies further out', () =>
		expect(stopAt(filled, 0, 4)).toBe(3));
	test('stays put when there is nothing left in that direction', () =>
		expect(stopAt(filled, 3, 4)).toBe(3));
});
