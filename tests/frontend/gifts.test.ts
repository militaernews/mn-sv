import { describe, expect, test } from 'bun:test';
import {
	chartDays,
	giftDaysGranted,
	giftRemaining,
	giftStatus,
	localInput
} from '#lib/admin/gifts.js';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 20, 12);
const base = { kind: 'pro', days: 3, maxUses: 5, uses: 1, validFrom: null, validUntil: null };

describe('gift admin helpers', () => {
	test('status covers active, scheduled, expired and used up', () => {
		expect(giftStatus(base, now)).toBe('active');
		expect(giftStatus({ ...base, validFrom: now + 1000 }, now)).toBe('scheduled');
		expect(giftStatus({ ...base, validUntil: now - 1000 }, now)).toBe('expired');
		expect(giftStatus({ ...base, uses: 5 }, now)).toBe('used-up');
		// 0 uses means unlimited.
		expect(giftStatus({ ...base, maxUses: 0, uses: 99 }, now)).toBe('active');
	});

	test('remaining claims and granted days', () => {
		expect(giftRemaining(base)).toBe(4);
		expect(giftRemaining({ ...base, maxUses: 0 })).toBeNull();
		expect(giftRemaining({ ...base, uses: 7 })).toBe(0);
		expect(giftDaysGranted(base)).toBe(3);
		expect(giftDaysGranted({ ...base, kind: 'reset' })).toBe(0);
	});

	test('chart days are gap-filled and capped', () => {
		expect(chartDays([])).toEqual([]);
		expect(
			chartDays([
				{ day: DAY, count: 2 },
				{ day: DAY * 3, count: 1 }
			])
		).toEqual([
			{ day: DAY, count: 2 },
			{ day: DAY * 2, count: 0 },
			{ day: DAY * 3, count: 1 }
		]);
		expect(
			chartDays(
				[
					{ day: DAY, count: 1 },
					{ day: DAY * 200, count: 1 }
				],
				10
			)
		).toHaveLength(10);
	});

	test('a datetime-local value is the local wall time', () => {
		expect(localInput(null)).toBe('');
		expect(localInput(new Date(2026, 11, 20, 22, 5).getTime())).toBe('2026-12-20T22:05');
	});
});
