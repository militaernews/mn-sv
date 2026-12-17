import { describe, expect, test } from 'bun:test';
import { rateLimiter } from '#lib/server/core/rateLimit.js';

describe('rate limiter', () => {
	test('blocks a key after the limit until the window has passed', () => {
		const limiter = rateLimiter(3, 1_000);
		for (let i = 0; i < 3; i++) {
			expect(limiter.allowed('a', 0)).toBe(true);
			limiter.hit('a', 0);
		}
		expect(limiter.allowed('a', 500)).toBe(false);
		expect(limiter.allowed('b', 500)).toBe(true);
		expect(limiter.allowed('a', 1_000)).toBe(true);
	});

	test('keeps memory bounded', () => {
		const limiter = rateLimiter(1, 1_000, 2);
		limiter.hit('a', 0);
		limiter.hit('b', 0);
		limiter.hit('c', 0);
		// The oldest key was forgotten.
		expect(limiter.allowed('a', 0)).toBe(true);
		expect(limiter.allowed('c', 0)).toBe(false);
	});
});
