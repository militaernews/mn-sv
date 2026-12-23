import { describe, expect, test } from 'bun:test';
import {
	changedTerms,
	chartDays,
	claimSeries,
	draftOf,
	GIFT_COLUMNS,
	giftDaysGranted,
	giftFields,
	giftRemaining,
	giftRow,
	giftStatus,
	giftTotals,
	localInput,
	localTime,
	outlook,
	QUICK,
	repeatDraft,
	runningOut,
	termsOf,
	wrongWindow,
	type GiftCode
} from '#lib/admin/gifts.js';
import { inOrder } from '#lib/admin/order.js';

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

const code = (change: Partial<GiftCode> = {}): GiftCode => ({
	...base,
	code: 'WINTER',
	maxUses: 50,
	uses: 40,
	createdAt: now - 10 * DAY,
	lastClaimAt: now - DAY,
	...change
});
/** `count` claims spread over the last days. */
const claims = (count: number, days: number) =>
	Array.from({ length: count }, (_, index) => ({
		claimedAt: now - ((index + 0.5) / count) * days * DAY
	}));

describe('what a running code is heading for', () => {
	test('a code is worth a look when its time or its places run out', () => {
		expect(runningOut(code(), now)).toBeNull();
		expect(runningOut(code({ validUntil: now + 2 * DAY }), now)).toBe('time');
		expect(runningOut(code({ validUntil: now + 4 * DAY }), now)).toBeNull();
		expect(runningOut(code({ uses: 45 }), now)).toBe('places');
		// A code for a handful of people is meant to run out, and one that is over needs nothing.
		expect(runningOut(code({ maxUses: 5, uses: 4 }), now)).toBeNull();
		expect(runningOut(code({ validUntil: now - 1 }), now)).toBeNull();
		expect(runningOut(code({ validFrom: now + DAY, validUntil: now + 2 * DAY }), now)).toBeNull();
	});

	test('the pace of the last week says when the last place goes', () => {
		// Two claims a day, ten places left.
		const seen = outlook(code(), claims(14, 7), now);
		expect(seen).toEqual({ kind: 'full', at: now + 5 * DAY });
	});

	test('or how many places are left at the end', () => {
		expect(outlook(code({ validUntil: now + 2 * DAY }), claims(14, 7), now)).toEqual({
			kind: 'left',
			count: 6
		});
		expect(outlook(code({ validUntil: now + 6 * DAY }), claims(14, 7), now)?.kind).toBe('full');
	});

	test('without a limit it says how many claims there will be', () => {
		expect(outlook(code({ maxUses: 0, validUntil: now + 3 * DAY }), claims(14, 7), now)).toEqual({
			kind: 'total',
			count: 46
		});
		expect(outlook(code({ maxUses: 0 }), claims(14, 7), now)).toBeNull();
	});

	test('older claims do not count, and nothing is foreseen for codes that are over', () => {
		expect(outlook(code(), [{ claimedAt: now - 8 * DAY }], now)).toEqual({ kind: 'quiet' });
		expect(outlook(code({ uses: 50 }), claims(14, 7), now)).toBeNull();
		expect(outlook(code({ validFrom: now + DAY }), [], now)).toBeNull();
		expect(outlook(code({ maxUses: 1, uses: 0 }), [], now)).toBeNull();
	});

	test('a code that is new is measured since it works', () => {
		// Four claims in two days are two a day, not four a week.
		const fresh = code({ createdAt: now - 2 * DAY, maxUses: 14, uses: 4 });
		expect(outlook(fresh, claims(4, 2), now)).toEqual({ kind: 'full', at: now + 5 * DAY });
	});
});

describe('the list of codes', () => {
	const rows = [
		code({ code: 'over', validUntil: now - DAY }),
		code({ code: 'later', validUntil: now + 9 * DAY }),
		code({ code: 'soon', validUntil: now + DAY }),
		code({ code: 'open', maxUses: 0, uses: 3 })
	].map((one) => giftRow(one, now));

	test('what ends next comes first, what is over comes last', () => {
		const order = inOrder(rows, 'ends', GIFT_COLUMNS, 'en').map(({ code }) => code);
		expect(order.slice(0, 2)).toEqual(['soon', 'later']);
	});

	test('totals count places only where a code still runs', () => {
		expect(giftTotals(rows)).toEqual({ active: 3, left: 20, open: 1, claims: 123, days: 369 });
	});

	test('the days of the chart reach from the start to today', () => {
		const start = Math.floor((now - 3 * DAY) / DAY) * DAY;
		const series = claimSeries(
			code({ validFrom: now - 3 * DAY }),
			[{ day: start + DAY, count: 2 }],
			now
		);
		expect(series.map(({ count }) => count)).toEqual([0, 2, 0, 0]);
		expect(series.at(-1)?.date).toBe(new Date(now).toISOString().slice(0, 10));
		expect(claimSeries(code(), [], now)).toEqual([]);
	});
});

describe('the forms', () => {
	const terms = { kind: 'pro', days: 7, maxUses: 50, validFrom: null, validUntil: now + 17_000 };

	test('a draft becomes terms only when its numbers are complete', () => {
		const draft = draftOf(terms);
		expect(termsOf(draft)).toMatchObject({ kind: 'pro', days: 7, maxUses: 50, validFrom: null });
		expect(termsOf({ ...draft, days: null })).toBeNull();
		expect(termsOf({ ...draft, days: 91 })).toBeNull();
		expect(termsOf({ ...draft, maxUses: undefined })).toBeNull();
		expect(termsOf({ ...draft, maxUses: 1.5 })).toBeNull();
		// The days of a usage reset mean nothing.
		expect(termsOf({ ...draft, kind: 'reset', days: null })).toMatchObject({ days: 1 });
	});

	test('a time nobody touched keeps its seconds and is no change', () => {
		expect(termsOf(draftOf(terms), terms)).toEqual(terms);
		expect(changedTerms(terms, termsOf(draftOf(terms), terms)!)).toEqual([]);
		const later = { ...draftOf(terms), until: '2027-01-05T08:00', days: 14 };
		expect(changedTerms(terms, termsOf(later, terms)!)).toEqual(['days', 'validUntil']);
		expect(changedTerms(terms, { ...terms, kind: 'reset', days: 1 })).toEqual(['kind']);
	});

	test('an end before the start is noticed', () => {
		expect(wrongWindow({ validFrom: now, validUntil: now })).toBe(true);
		expect(wrongWindow({ validFrom: now, validUntil: now + 1 })).toBe(false);
		expect(wrongWindow({ validFrom: null, validUntil: now })).toBe(false);
	});

	test('another code like this one runs for as long, from now on', () => {
		const model = code({ validFrom: now - 20 * DAY, validUntil: now - 6 * DAY });
		const draft = repeatDraft(model, now);
		expect(draft).toMatchObject({ kind: 'pro', days: 3, maxUses: 50, from: '' });
		expect(localTime(draft.until)).toBe(now + 14 * DAY);
		expect(repeatDraft(code(), now).until).toBe('');
	});

	test('fields carry the exact moment, whatever the time zone', () => {
		expect(giftFields('WINTER', terms)).toEqual({
			code: 'WINTER',
			kind: 'pro',
			days: '7',
			maxUses: '50',
			validFrom: '',
			validUntil: '2026-12-20T12:00:17',
			tzOffset: '0'
		});
	});

	test('one-tap changes appear only where they help', () => {
		const planned = code({ validFrom: now + DAY, validUntil: now + 8 * DAY });
		expect(QUICK.start(planned, now)).toMatchObject({ validFrom: null });
		expect(QUICK.start(code(), now)).toBeNull();

		expect(QUICK.longer(code(), now)).toBeNull();
		expect(QUICK.longer(planned, now)?.validUntil).toBe(now + 15 * DAY);
		// A code that is over runs again from now, not from its old end.
		expect(QUICK.longer(code({ validUntil: now - 90 * DAY }), now)?.validUntil).toBe(now + 7 * DAY);
		expect(QUICK.longer(code({ uses: 50, validUntil: now + DAY }), now)).toBeNull();

		expect(QUICK.more(code({ uses: 50 }), now)?.maxUses).toBe(60);
		expect(QUICK.more(code({ maxUses: 0 }), now)).toBeNull();
		expect(QUICK.more(code({ validUntil: now - DAY }), now)).toBeNull();

		// Ending a planned code leaves no window that starts behind its end.
		const stopped = QUICK.stop(planned, now)!;
		expect(wrongWindow(stopped)).toBe(false);
		expect(giftStatus({ ...stopped, uses: 0 }, now)).toBe('expired');
		expect(QUICK.stop(code({ validUntil: now - DAY }), now)).toBeNull();
	});
});
