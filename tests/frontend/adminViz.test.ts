import { describe, expect, test } from 'bun:test';
import { bySize, coverage } from '#lib/admin/viz.js';

const stored = [
	{ name: 'memes', count: 20_000 },
	{ name: 'newsmix', count: 100_000 }
];

describe('whether stored pictures can be found', () => {
	test('an index as large as the largest collection covers it', () => {
		expect(coverage(stored, [{ name: 'media', points: 112_000 }])).toEqual({
			state: 'complete',
			found: 112_000
		});
		// The two numbers are read a moment apart.
		expect(coverage(stored, [{ name: 'media', points: 99_500 }]).state).toBe('complete');
	});

	test('a smaller index names the least that must be missing', () => {
		expect(
			coverage(stored, [
				{ name: 'old', points: 70_000 },
				{ name: 'media', points: 90_000 }
			])
		).toEqual({ state: 'gap', found: 90_000, missing: 10_000 });
	});

	test('no index and nothing to compare with are different things', () => {
		expect(coverage(stored, [])).toEqual({ state: 'silent' });
		expect(coverage(stored, [{ name: 'media', points: 0 }])).toEqual({ state: 'silent' });
		expect(coverage(null, [{ name: 'media', points: 5 }])).toEqual({ state: 'unknown', found: 5 });
		expect(coverage([], [{ name: 'media', points: 5 }]).state).toBe('unknown');
	});

	test('collections are listed by size', () => {
		const rows = [...stored, { name: 'art', count: 20_000 }];
		expect(bySize(rows, ({ count }) => count).map(({ name }) => name)).toEqual([
			'newsmix',
			'art',
			'memes'
		]);
	});
});
