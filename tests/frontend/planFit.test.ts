import { describe, expect, test } from 'bun:test';
import {
	NEEDS,
	NEED_IDS,
	daysLeft,
	fittingPlan,
	includes,
	missingIn,
	readWishes,
	starsPerDay,
	type NeedId
} from '../../frontend/src/lib/pricing/planFit.js';
import { PLANS } from '../../frontend/src/lib/plans.js';
import { RIGHTS } from '../../frontend/src/lib/rights.js';

const LIMIT = 20;
const fit = (needs: NeedId[], uses: number | null = null) => fittingPlan({ needs, uses }, LIMIT);

describe('fittingPlan', () => {
	test('says nothing before the first answer', () => {
		expect(fit([])).toBeNull();
	});

	test('takes the lowest level that covers every wish', () => {
		expect(fit(['compare'])).toBe('free');
		expect(fit(['compare', 'viz'])).toBe('pro');
		expect(fit(['viz', 'geo', 'chart'])).toBe('pro');
		expect(fit(['viz', 'watermark'])).toBe('max');
	});

	test('counts the daily uses: up to the limit is Pro, more is Max', () => {
		expect(fit([], LIMIT)).toBe('pro');
		expect(fit([], LIMIT + 1)).toBe('max');
		expect(fit(['viz'], 5)).toBe('pro');
		expect(fit(['viz'], 35)).toBe('max');
	});

	test('the limit does not matter to somebody who only needs free pages', () => {
		expect(fit(['compare', 'convert'], 35)).toBe('free');
	});
});

describe('missingIn', () => {
	test('names what a level leaves open', () => {
		const wishes = { needs: ['compare', 'viz', 'watermark'] as NeedId[], uses: 30 };
		expect(missingIn('free', wishes, LIMIT)).toEqual({ needs: ['viz', 'watermark'], uses: true });
		expect(missingIn('pro', wishes, LIMIT)).toEqual({ needs: ['watermark'], uses: true });
		expect(missingIn('max', wishes, LIMIT)).toEqual({ needs: [], uses: false });
	});

	test('the fitting level never leaves anything open', () => {
		for (const need of NEED_IDS) {
			for (const uses of [null, 1, LIMIT, LIMIT + 1]) {
				const wishes = { needs: [need], uses };
				const plan = fittingPlan(wishes, LIMIT)!;
				expect(missingIn(plan, wishes, LIMIT)).toEqual({ needs: [], uses: false });
			}
		}
	});
});

describe('levels', () => {
	test('follow the rights the server checks', () => {
		expect(NEEDS.viz).toBe(RIGHTS.apps);
		expect(NEEDS.watermark).toBe(RIGHTS.brand);
		expect(NEEDS.history).toBe(RIGHTS.history);
	});

	test('Max contains everything of Pro, and Pro everything that is free', () => {
		for (const need of NEED_IDS) {
			expect(includes('max', NEEDS[need])).toBe(true);
			if (includes('free', NEEDS[need])) expect(includes('pro', NEEDS[need])).toBe(true);
		}
	});
});

test('plans are 30-day passes and Max costs more than Pro', () => {
	expect(PLANS.pro.days).toBe(30);
	expect(PLANS.max.days).toBe(30);
	expect(PLANS.pro.stars).toBeLessThan(PLANS.max.stars);
});

test('starsPerDay divides the price by the length of the pass', () => {
	expect(starsPerDay('max')).toBe(PLANS.max.stars / PLANS.max.days);
	expect(starsPerDay('pro')).toBeCloseTo(6.67, 2);
});

test('daysLeft counts a started day and never goes below zero', () => {
	const now = Date.UTC(2026, 11, 22);
	expect(daysLeft(now + 86_400_000 * 3, now)).toBe(3);
	// The reader's clock is five seconds slow.
	expect(daysLeft(now + 86_400_000 * 30 + 5000, now)).toBe(30);
	expect(daysLeft(now + 1, now)).toBe(1);
	expect(daysLeft(now - 1, now)).toBe(0);
	expect(daysLeft((now + 86_400_000 * 2) / 1000, now)).toBe(2);
});

describe('readWishes', () => {
	const read = (query: string) => readWishes(new URLSearchParams(query), 40);

	test('reads a shared link and keeps the order of the page', () => {
		expect(read('need=assistant,viz&uses=25')).toEqual({ needs: ['viz', 'assistant'], uses: 25 });
	});

	test('drops what it does not know', () => {
		expect(read('need=viz,teleport&uses=many')).toEqual({ needs: ['viz'], uses: null });
		expect(read('uses=0')).toEqual({ needs: [], uses: null });
		expect(read('uses=999')).toEqual({ needs: [], uses: 40 });
		expect(read('')).toEqual({ needs: [], uses: null });
	});
});
