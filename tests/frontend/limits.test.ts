import { describe, expect, test } from 'bun:test';
import { dailyLimit, formatDuration } from '#lib/limits.js';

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
		// The older one is no longer counted, so it says nothing about the next one.
		expect(state.resetInMs).toBe(22 * hour);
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
	test('counts days from two days on', () => {
		expect(formatDuration(11.2 * 24 * hour, 'en')).toBe('12 days');
		expect(formatDuration(11.2 * 24 * hour, 'de')).toBe('12 Tage');
	});

	test('uses hours and minutes below that', () => {
		expect(formatDuration(33 * hour, 'en')).toBe('33 hr');
		expect(formatDuration(90 * 60_000, 'en')).toBe('1 hr 30 min');
		expect(formatDuration(90 * 60_000, 'de')).toBe('1 Std. 30 Min.');
		expect(formatDuration(5 * 60_000 + 1000, 'en')).toBe('6 min');
	});

	test('never says less than a minute', () => {
		expect(formatDuration(-1000, 'en')).toBe('1 min');
		expect(formatDuration(Number.NaN, 'en')).toBe('1 min');
		expect(formatDuration(Number.POSITIVE_INFINITY, 'en')).toBe('1 min');
	});
});
