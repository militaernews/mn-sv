import { describe, expect, test } from 'bun:test';
import { activity } from '#lib/feed/activity.js';

const week = (posts: number) => Array.from({ length: 7 }, () => ({ posts, forwards: 0 }));

describe('feed activity level', () => {
	test('nothing collected scores nothing', () => {
		expect(activity([]).score).toBe(0);
		expect(activity(week(0)).score).toBe(0);
	});

	test('full coverage at a rising pace scores high', () => {
		// Every day busy, the last week twice the week before: pace is full.
		const result = activity([...week(5), ...week(10)]);
		expect(result.busyDays).toBe(14);
		expect(result.momentum).toBe(2);
		expect(result.score).toBe(100);
		expect(result.peak).toBe(10);
	});

	test('a partial week at a level pace scores middling', () => {
		// Four busy days per week, the same both weeks: no momentum either way.
		const pattern = [5, 5, 5, 5, 0, 0, 0].map((posts) => ({ posts, forwards: 0 }));
		const result = activity([...pattern, ...pattern]);
		expect(result.busyDays).toBe(8);
		expect(result.momentum).toBe(1);
		expect(result.score).toBe(54);
	});

	test('a rising week scores above a falling one', () => {
		const rising = activity([...week(5), ...week(10)]);
		const falling = activity([...week(10), ...week(5)]);
		expect(rising.score).toBeGreaterThan(falling.score);
		expect(falling.momentum).toBe(0.5);
	});

	test('sums posts and forwards and averages per day', () => {
		const result = activity([
			{ posts: 4, forwards: 1 },
			{ posts: 6, forwards: 2 }
		]);
		expect(result.posts).toBe(10);
		expect(result.forwards).toBe(3);
		expect(result.mean).toBe(5);
	});
});
