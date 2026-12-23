import { describe, expect, test } from 'bun:test';
import {
	bucketFor,
	ceilingOf,
	columnsOf,
	DAY,
	decades,
	dotsOf,
	factsOf,
	growthOf,
	HOUR,
	meanOf,
	periodBefore,
	quartersOf,
	roofOf,
	sizeMatters,
	slotsOf,
	weekChange,
	type Slot
} from '#lib/newsmix/stats/figures.js';

/** Monday, 2 November 2026. */
const MONDAY = Date.UTC(2026, 10, 2) / 1000;
const days = (posts: number[], start = MONDAY): Slot[] =>
	posts.map((count, i) => ({ at: start + i * DAY, posts: count, forwards: Math.round(count / 4) }));

describe('slotsOf', () => {
	test('covers the window and fills the silent ones in', () => {
		const rows = days([10, 0, 30]).filter((row) => row.posts);
		const slots = slotsOf(rows, MONDAY + 3 * DAY, 4, DAY);
		expect(slots.map((slot) => slot.posts)).toEqual([0, 10, 0, 30]);
		expect(slots[0].at).toBe(MONDAY - DAY);
	});

	test('works for hours and for an empty window', () => {
		expect(slotsOf([], MONDAY, 24, HOUR)[0].at).toBe(MONDAY - DAY);
		expect(slotsOf([], MONDAY, 0, DAY)).toEqual([]);
	});
});

describe('columnsOf', () => {
	test('days stay days', () => {
		expect(columnsOf(days([1, 2, 3]), 'day').map((column) => column.posts)).toEqual([1, 2, 3]);
	});

	test('weeks start on Monday, and the ones at the edges know how many days they hold', () => {
		const columns = columnsOf(days(Array(12).fill(10), MONDAY - 2 * DAY), 'week');
		expect(columns.map(({ length, posts, from }) => [length, posts, from])).toEqual([
			[2, 20, 0],
			[7, 70, 2],
			[3, 30, 9]
		]);
		expect(columns[1].at).toBe(MONDAY);
	});

	test('columns get wider with the window', () => {
		expect(bucketFor(24, true)).toBe('hour');
		expect(bucketFor(90, false)).toBe('day');
		expect(bucketFor(365, false)).toBe('week');
		expect(bucketFor(900, false)).toBe('month');
	});
});

test('roofOf stays close to the largest value', () => {
	expect([3_079, 2_390, 1_000, 87, 0.7, 9.5].map(roofOf)).toEqual([
		4_000, 2_400, 1_000, 100, 0.8, 10
	]);
	expect(roofOf(0)).toBe(1);
	expect(roofOf(NaN)).toBe(1);
});

describe('meanOf', () => {
	test('a day without any post is a gap, a silent hour is not', () => {
		expect(meanOf(days([10, 0, 20]))).toBe(15);
		expect(meanOf(days([10, 0, 20]), true)).toBe(10);
		expect(meanOf([])).toBe(0);
	});
});

describe('periodBefore', () => {
	const today = MONDAY + 14 * DAY;

	test('sums up the same number of days before the window', () => {
		const before = periodBefore(days([...Array(7).fill(100), ...Array(7).fill(120)]), today, 7);
		expect(before).toEqual({ mean: 100, forwardShare: 0.25 });
	});

	test('says nothing when one of the two has gaps', () => {
		expect(periodBefore(days([...Array(7).fill(100), ...Array(7).fill(0)]), today, 7)).toBeNull();
		expect(periodBefore(days(Array(7).fill(120), MONDAY + 7 * DAY), today, 7)).toBeNull();
	});
});

describe('factsOf', () => {
	const fact = (slots: Slot[], id: string, hourly = false) =>
		factsOf(slots, hourly).find((one) => one.id === id);

	test('finds the busiest day and how far it is above the average', () => {
		expect(fact(days([10, 10, 40, 20]), 'peak')).toEqual({
			id: 'peak',
			slots: [2],
			value: 40,
			change: 1
		});
	});

	test('compares the last week with the one before', () => {
		const slots = days([...Array(7).fill(100), ...Array(7).fill(150)]);
		expect(fact(slots, 'week')).toEqual({
			id: 'week',
			slots: [7, 8, 9, 10, 11, 12, 13],
			value: 1050,
			change: 0.5
		});
		expect(fact(slots.slice(1), 'week')).toBeUndefined();
	});

	test('notices a weekday that always differs, but not small swings', () => {
		const sundays = days(Array.from({ length: 28 }, (_, i) => (i % 7 === 6 ? 50 : 100)));
		const rhythm = fact(sundays, 'rhythm')!;
		expect(rhythm.slots).toEqual([6, 13, 20, 27]);
		expect(rhythm.value).toBe(50);
		expect(rhythm.change).toBeCloseTo(-0.462, 2);
		expect(
			fact(days(Array.from({ length: 28 }, (_, i) => (i % 7 === 6 ? 97 : 100))), 'rhythm')
		).toBeUndefined();
	});

	test('hours get a quietest one instead of a weekday', () => {
		const hours = days([5, 0, 10, 5]);
		expect(fact(hours, 'low', true)?.slots).toEqual([1]);
		expect(fact(hours, 'rhythm', true)).toBeUndefined();
	});

	test('nothing was posted: nothing to say', () => {
		expect(factsOf(days([0, 0, 0]), false)).toEqual([]);
	});
});

test('weekChange compares with the average of the weeks before, from a few posts on', () => {
	expect(weekChange([100, 100, 100, 150])).toBeCloseTo(0.5);
	expect(weekChange([1, 2, 3, 40])).toBeNull();
	expect(weekChange([5])).toBeNull();
});

describe('size and reach', () => {
	const row = (id: number, subscribers: number | null, err: number | null) => ({
		channelId: id,
		name: `Channel ${id}`,
		username: null,
		bias: null,
		subscribers,
		err,
		err24: null,
		er: null
	});

	test('only channels with both figures are drawn, smallest first', () => {
		const dots = dotsOf(
			[row(1, 500, 10), row(2, null, 10), row(3, 100, 20), row(4, 9, null)],
			'err'
		);
		expect(dots.map((dot) => dot.channelId)).toEqual([3, 1]);
	});

	test('quarters hold the same number of channels and say who does better', () => {
		const falling = dotsOf(
			Array.from({ length: 40 }, (_, i) => row(i, (i + 1) * 100, 50 - i)),
			'err'
		);
		const quarters = quartersOf(falling);
		expect(quarters.map((quarter) => quarter.channels)).toEqual([10, 10, 10, 10]);
		expect(quarters[0]).toMatchObject({ from: 100, to: 1000, median: 45.5 });
		expect(sizeMatters(quarters)).toBe('small');
		expect(sizeMatters(quarters.toReversed())).toBe('large');
		expect(sizeMatters([quarters[0], quarters[0]])).toBe('even');
		expect(quartersOf(falling.slice(0, 19))).toEqual([]);
		expect(sizeMatters([])).toBeNull();
	});

	test('one extreme value does not set the scale', () => {
		const usual = Array.from({ length: 50 }, (_, i) => i);
		expect(ceilingOf(usual)).toBe(50);
		expect(ceilingOf([...usual, 900])).toBe(60);
		expect(ceilingOf([])).toBe(1);
	});

	test('decades are the round sizes in between', () => {
		expect(decades(240, 310_000)).toEqual([1_000, 10_000, 100_000]);
	});
});

describe('growthOf', () => {
	test('puts all channels on one axis and one scale', () => {
		const growth = growthOf(
			{
				one: [
					[MONDAY + 60, 1000],
					[MONDAY + 2 * DAY + 60, 1100]
				],
				two: [
					[MONDAY + DAY, 200],
					[MONDAY + 2 * DAY, 190]
				],
				none: []
			},
			['one', 'two', 'none', 'unknown']
		);
		expect(growth.days).toEqual([MONDAY, MONDAY + DAY, MONDAY + 2 * DAY]);
		expect(growth.lines.map((line) => line.username)).toEqual(['one', 'two']);
		const [one, two] = growth.lines;
		expect(one.counts).toEqual([1000, 1000, 1100]);
		expect(one).toMatchObject({ last: 1100, change: 100, perDay: 50 });
		expect(two.counts).toEqual([null, 200, 190]);
		expect(two.growth[0]).toBeNull();
		expect(two.perDay).toBe(-10);
		expect(growth.high).toBeCloseTo(10);
		expect(growth.low).toBeCloseTo(-5);
	});

	test('a single reading is a value without a change', () => {
		const growth = growthOf({ one: [[MONDAY, 10]] }, ['one']);
		expect(growth.lines[0]).toMatchObject({ last: 10, change: 0, percent: 0, perDay: 0 });
	});
});
