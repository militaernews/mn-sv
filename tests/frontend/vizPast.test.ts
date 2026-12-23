/** The list of past picture searches. */
import { describe, expect, test } from 'bun:test';
import {
	MOST_PAST,
	cleanPast,
	fromOld,
	remember,
	wordsId,
	type PastSearch
} from '#lib/viz/past.js';

const entry = (id: string, at = 1): PastSearch => ({ id, at, text: id, within: '', found: 3 });

describe('past searches', () => {
	test('are kept once, the newest first', () => {
		const list = ['a', 'b', 'a'].reduce<PastSearch[]>(
			(all, id, at) => remember(all, entry(id, at)),
			[]
		);
		expect(list.map(({ id, at }) => [id, at])).toEqual([
			['a', 2],
			['b', 1]
		]);
	});

	test('show the same photo once, also when it was opened again', () => {
		const photo = { picture: 'data:image/webp;base64,AA' };
		const list = remember([{ ...entry('first'), ...photo }, entry('words')], {
			...entry('second', 2),
			...photo
		});
		expect(list.map(({ id }) => id)).toEqual(['second', 'words']);
	});

	test('do not grow without end', () => {
		const list = Array.from({ length: 40 }, (_, index) => entry(`s${index}`));
		const all = list.reduce<PastSearch[]>(remember, []);
		expect(all).toHaveLength(MOST_PAST);
		expect(all[0].id).toBe('s39');
	});

	test('treat the same words as one search', () => {
		expect(wordsId('Tank Crossing')).toBe(wordsId('tank crossing'));
	});

	test('survive only when they make sense', () => {
		const good = { ...entry('x'), picture: 'data:image/webp;base64,AA', first: 5 };
		expect(
			cleanPast([good, null, { id: 1 }, { ...entry('y'), picture: 'https://example.org' }])
		).toEqual([good, entry('y')]);
		expect(cleanPast('nonsense')).toEqual([]);
	});

	test('take over the searches for words of the page before', () => {
		const old = [
			{ timestamp: 20, results: 7, searchParams: { tags: ['tank', 'river'], collection: 'memes' } },
			{ timestamp: 10, results: 2, searchParams: { tags: ['tank', 'river'], collection: '' } },
			{ timestamp: 5, results: 1, searchParams: { tags: [], imageFileName: 'photo.jpg' } }
		];
		expect(fromOld(old)).toEqual([
			{ id: 'words:tank river', at: 20, text: 'tank river', within: 'memes', found: 7 }
		]);
		expect(fromOld(undefined)).toEqual([]);
	});
});
