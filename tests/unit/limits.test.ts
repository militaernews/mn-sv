import { describe, expect, test } from 'bun:test';
import { dailyLimit, formatDuration } from '../../frontend/src/lib/limits.js';

const now = new Date('2026-11-29T12:00:00Z').getTime();
const hour = 3_600_000;

describe('daily limits', () => {
	test('a fresh quota is full and resets in 24 hours', () => {
		const state = dailyLimit([], 20, now);
		expect(state.used).toBe(0);
		expect(state.remaining).toBe(20);
		expect(state.fraction).toBe(1);
		expect(state.projectedFraction).toBe(1);
		expect(state.resetInMs).toBe(24 * hour);
	});

	test('counts only opens inside the rolling 24-hour window', () => {
		const state = dailyLimit([now - 2 * hour, now - 25 * hour], 20, now);
		expect(state.used).toBe(1);
		expect(state.remaining).toBe(19);
		expect(state.fraction).toBeCloseTo(0.95);
	});

	test('never reports negative remaining or fractions', () => {
		const state = dailyLimit(
			Array.from({ length: 25 }, (_, i) => now - i * hour),
			20,
			now
		);
		expect(state.remaining).toBe(0);
		expect(state.fraction).toBe(0);
		expect(state.projectedFraction).toBe(0);
	});

	test('countdown points at the next open expiring', () => {
		const state = dailyLimit([now - 10 * hour, now - 2 * hour], 20, now);
		expect(state.resetInMs).toBe(14 * hour);
	});

	test('the projection line sits below the current remainder under constant use', () => {
		const state = dailyLimit([now - 2 * hour, now - hour, now], 20, now);
		expect(state.projectedFraction).toBeLessThan(state.fraction);
		expect(state.projectedFraction).toBeGreaterThanOrEqual(0);
	});
});

describe('formatDuration', () => {
	test('uses days and hours above a day', () => {
		expect(formatDuration(33 * hour)).toBe('1d 9h');
		expect(formatDuration(24 * hour)).toBe('1d 0h');
	});

	test('uses hours and minutes below a day', () => {
		expect(formatDuration(90 * 60_000)).toBe('1h 30m');
		expect(formatDuration(5 * 60_000 + 1000)).toBe('6m');
	});

	test('clamps negative and non-finite values', () => {
		expect(formatDuration(-1000)).toBe('0m');
		expect(formatDuration(Number.NaN)).toBe('0m');
		expect(formatDuration(Number.POSITIVE_INFINITY)).toBe('0m');
	});
});
