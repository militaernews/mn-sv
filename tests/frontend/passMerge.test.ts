import { describe, expect, test } from 'bun:test';
import { mergePass, PASS_DAY } from '#lib/passMerge.js';

const NOW = 1_800_000_000_000;

describe('merging gift and reward passes', () => {
	test('starts a new pass when none is running or it has expired', () => {
		expect(mergePass(null, 'pro', 7, NOW)).toEqual({ plan: 'pro', exp: NOW + 7 * PASS_DAY });
		expect(mergePass({ plan: 'max', exp: NOW - 1 }, 'pro', 7, NOW)).toEqual({
			plan: 'pro',
			exp: NOW + 7 * PASS_DAY
		});
	});

	test('adds days to a running pass of the same plan', () => {
		const current = { plan: 'pro', exp: NOW + 20 * PASS_DAY };
		expect(mergePass(current, 'pro', 7, NOW)).toEqual({
			plan: 'pro',
			exp: NOW + 27 * PASS_DAY
		});
	});

	test('a Pro gift never downgrades a running Max pass', () => {
		const current = { plan: 'max', exp: NOW + 30 * PASS_DAY };
		expect(mergePass(current, 'pro', 10, NOW)).toEqual({
			plan: 'max',
			exp: NOW + 40 * PASS_DAY
		});
	});

	test('a higher plan replaces the lower one and keeps the remaining time', () => {
		const current = { plan: 'pro', exp: NOW + 10 * PASS_DAY };
		expect(mergePass(current, 'max', 30, NOW)).toEqual({
			plan: 'max',
			exp: NOW + 40 * PASS_DAY
		});
	});

	test('ignores non-paid role plans and negative days', () => {
		expect(mergePass({ plan: 'admin', exp: NOW + PASS_DAY }, 'pro', 7, NOW)).toEqual({
			plan: 'pro',
			exp: NOW + 7 * PASS_DAY
		});
		expect(mergePass({ plan: 'pro', exp: NOW + PASS_DAY }, 'pro', -5, NOW)).toEqual({
			plan: 'pro',
			exp: NOW + PASS_DAY
		});
	});
});
