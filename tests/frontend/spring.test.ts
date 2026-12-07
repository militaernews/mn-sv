import { describe, expect, test } from 'bun:test';
import { spring, springBetween } from '#lib/spring.js';

describe('spring easing', () => {
	test('starts at zero and lands exactly on one', () => {
		expect(spring(0)).toBe(0);
		expect(spring(1)).toBe(1);
	});

	test('overshoots the target just slightly on the way', () => {
		const peak = Math.max(...Array.from({ length: 101 }, (_, i) => spring(i / 100)));
		expect(peak).toBeGreaterThan(1);
		expect(peak).toBeLessThan(1.1);
	});

	test('clamps progress outside the 0..1 range', () => {
		expect(spring(-0.5)).toBe(0);
		expect(spring(1.5)).toBe(1);
	});

	test('interpolates between two values and ends exactly on the target', () => {
		expect(springBetween(0, 100, 0)).toBe(0);
		expect(springBetween(0, 100, 1)).toBe(100);
		expect(springBetween(40, 100, 1)).toBe(100);
		const mid = springBetween(0, 100, 0.5);
		expect(mid).toBeGreaterThan(50); // the back ease is ahead of linear halfway
		expect(mid).toBeLessThan(110);
	});
});
