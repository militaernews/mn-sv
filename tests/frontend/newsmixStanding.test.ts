import { describe, expect, test } from 'bun:test';
import {
	aheadShare,
	COLUMNS,
	fieldScale,
	highlights,
	placeAt,
	standingOf,
	type Standing,
	type Standings
} from '#lib/newsmix/standing.js';

const runner = (channelId: number, value: number | null) => ({
	channelId,
	name: `Channel ${String(channelId).padStart(3, '0')}`,
	flag: null,
	value
});
/** Channel 1 has the highest value, channel 100 the lowest. */
const hundred = Array.from({ length: 100 }, (_, i) => runner(i + 1, 1000 - i * 10));

describe('where a channel stands', () => {
	test('is its place, how many it leads and the value in the middle', () => {
		expect(standingOf('cited', 20, hundred)).toMatchObject({
			value: 810,
			place: 20,
			of: 100,
			ahead: 80,
			typical: 500
		});
	});

	test('shows two rivals on each side, and more on one side at the ends', () => {
		const places = (id: number) =>
			standingOf('cited', id, hundred)?.ladder.map((rival) => rival.place);
		expect(places(20)).toEqual([18, 19, 20, 21, 22]);
		expect(places(1)).toEqual([1, 2, 3, 4, 5]);
		expect(places(100)).toEqual([96, 97, 98, 99, 100]);
	});

	test('names the first one only when the ladder does not', () => {
		expect(standingOf('cited', 20, hundred)?.leader?.channelId).toBe(1);
		expect(standingOf('cited', 3, hundred)?.leader).toBeNull();
	});

	test('shares a place among equals and lists the channel itself first', () => {
		const field = [9, 7, 7, 7, 2, 1].map((value, i) => runner(i + 1, value));
		const standing = standingOf('cited', 4, field);
		expect(standing).toMatchObject({ place: 2, ahead: 2 });
		expect(standing?.ladder.map((rival) => [rival.channelId, rival.place])).toEqual([
			[1, 1],
			[4, 2],
			[2, 2],
			[3, 2],
			[5, 5]
		]);
	});

	test('thins a large field out, but keeps its ends and the channel in it', () => {
		for (const id of [1, 2, 37, 99, 100]) {
			const standing = standingOf('cited', id, hundred) as Standing;
			expect(standing.field).toHaveLength(COLUMNS);
			expect(standing.field[0]).toBe(1000);
			expect(standing.field.at(-1)).toBe(10);
			expect(standing.field[standing.at]).toBe(standing.value);
			expect(standing.field).toEqual(standing.field.toSorted((a, b) => b - a));
			expect(placeAt(standing, standing.at)).toBe(id);
			expect(placeAt(standing, 0)).toBe(1);
			expect(placeAt(standing, COLUMNS - 1)).toBe(100);
		}
	});

	test('is unknown without a value, and among too few channels', () => {
		expect(standingOf('err', 1, [runner(1, null), ...hundred.slice(1)])).toBeNull();
		expect(standingOf('err', 1, hundred.slice(0, 4))).toBeNull();
		expect(standingOf('err', 500, hundred)).toBeNull();
	});

	test('never claims to be ahead of everybody', () => {
		expect(aheadShare({ ahead: 999, of: 1000 })).toBe(99);
		expect(aheadShare({ ahead: 0, of: 7 })).toBe(0);
	});
});

describe('what is special about a channel', () => {
	const at = (key: Standing['key'], place: number, of: number, value = 5) =>
		({ key, place, of, value }) as Standing;
	const all = (list: Partial<Standings>): Standings => ({
		all: [],
		region: [],
		language: [],
		...list
	});

	test('is a podium or the best tenth, in the widest field where it is true', () => {
		const found = highlights(
			all({
				all: [at('cited', 12, 242), at('err', 90, 242)],
				region: [at('cited', 2, 60), at('err', 3, 60)],
				language: [at('err', 1, 30)]
			})
		);
		expect(found).toEqual([
			{ key: 'cited', scope: 'all', place: 12, of: 242, top: 5 },
			{ key: 'err', scope: 'region', place: 3, of: 60, top: null }
		]);
	});

	test('leaves out how much a channel posts, empty figures and small fields', () => {
		expect(
			highlights(
				all({
					all: [at('posts', 1, 242), at('perDay', 1, 242), at('citing', 1, 242, 0)],
					region: [at('subscribers', 3, 6)]
				})
			)
		).toEqual([]);
	});

	test('names the best ones first and not too many', () => {
		const found = highlights(
			all({
				all: [at('cited', 20, 242), at('citing', 3, 242), at('er', 1, 242), at('err', 9, 242)]
			})
		);
		expect(found.map((entry) => entry.key)).toEqual(['er', 'citing', 'err']);
	});
});

describe('the scale of a field', () => {
	test('is even while the values are close', () => {
		const scale = fieldScale({ field: [42, 30, 18, 3], typical: 18 });
		expect(scale).toMatchObject({ log: false, ticks: [50, 25, 0] });
		expect(scale.y(25)).toBe(0.5);
	});

	test('goes by orders of magnitude when a few are far ahead', () => {
		const scale = fieldScale({ field: [1_000_000, 5000, 1000, 0], typical: 5000 });
		expect(scale.log).toBe(true);
		expect(scale.ticks).toEqual([1_000_000, 100_000, 10_000, 1000]);
		expect(scale.y(1_000_000)).toBe(1);
		expect(scale.y(1000)).toBe(0);
		expect(scale.y(0)).toBe(0);
	});

	test('survives a field without anything in it', () => {
		const scale = fieldScale({ field: [0, 0, 0], typical: 0 });
		expect(scale.y(0)).toBe(0);
		expect(scale.ticks).toEqual([0]);
	});
});
