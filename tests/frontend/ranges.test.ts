import { describe, expect, test } from 'bun:test';
import { RANGE_DAYS, rangesFor, rangeFrom } from '#lib/ranges.js';

describe('time ranges', () => {
	test('Pro is stuck to 24h, 7d and 30d; everyone else gets all six', () => {
		expect(rangesFor('pro')).toEqual(['24h', '7d', '30d']);
		expect(rangesFor('free')).toHaveLength(6);
		expect(rangesFor(undefined)).toHaveLength(6);
	});

	test('a URL value is clamped to what the viewer may pick', () => {
		expect(rangeFrom('90d', 'pro')).toBe('30d');
		expect(rangeFrom('90d', 'free')).toBe('90d');
		expect(rangeFrom('all', 'pro')).toBe('30d');
		expect(rangeFrom('all', null)).toBe('all');
		expect(rangeFrom(null, 'pro')).toBe('30d');
		expect(rangeFrom('nonsense', 'pro')).toBe('30d');
	});

	test('each window knows its length, all time is zero', () => {
		expect(RANGE_DAYS['24h']).toBe(1);
		expect(RANGE_DAYS['1y']).toBe(365);
		expect(RANGE_DAYS.all).toBe(0);
	});
});
