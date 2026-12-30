import { describe, expect, test } from 'bun:test';
import { parsePaymentPayload, subscriptionStats } from '#lib/server/billing/subscriptions.js';
import { PLANS } from '#lib/plans.js';

const now = new Date('2026-11-28T12:00:00Z').getTime();
const day = 86_400_000;

describe('subscription stats', () => {
	test('parses invoice payloads', () => {
		expect(parsePaymentPayload('mn:max:42')).toEqual({ plan: 'max', uid: 42 });
		expect(parsePaymentPayload('mn:pro:7')).toEqual({ plan: 'pro', uid: 7 });
		expect(parsePaymentPayload('donation:100:7')).toBeNull();
		expect(parsePaymentPayload('mn:gold:7')).toBeNull();
	});

	test('counts active passes, renewals and Stars revenue', () => {
		const stats = subscriptionStats(
			[
				{ payload: 'mn:pro:1', date: now - 10 * day },
				{ payload: 'mn:pro:1', date: now - 2 * day },
				{ payload: 'mn:max:2', date: now - 3 * day },
				{ payload: 'mn:pro:3', date: now - 60 * day },
				{ payload: 'mn:pro:4', date: now - 29 * day }
			],
			now
		);
		expect(stats.active).toBe(3);
		expect(stats.pro).toBe(2);
		expect(stats.max).toBe(1);
		expect(stats.renewals).toBe(1);
		expect(stats.stars).toBe(4 * PLANS.pro.stars + PLANS.max.stars);
		expect(stats.expiring7d).toBe(1);
		expect(stats.new7d).toBe(2);
	});

	test('reads recent Stars payments from the data API, not Telegram updates', async () => {
		const calls: string[] = [];
		const originalFetch = globalThis.fetch;
		const originalBase = process.env.API_BASE_URL;
		globalThis.fetch = (async (url: string) => {
			calls.push(String(url));
			return Response.json({ payments: [{ payload: 'mn:max:5', date: now }] });
		}) as typeof fetch;
		try {
			process.env.API_BASE_URL = 'http://localhost:3793';
			const { fetchRecentPayments } = await import('#lib/server/billing/subscriptions.js');
			expect(await fetchRecentPayments()).toEqual([{ payload: 'mn:max:5', date: now }]);
			expect(calls.join(' ')).toContain('/payments');
			expect(calls.join(' ')).not.toContain('api.telegram.org');
		} finally {
			globalThis.fetch = originalFetch;
			if (originalBase === undefined) delete process.env.API_BASE_URL;
			else process.env.API_BASE_URL = originalBase;
		}
	});
});

describe('referral API', () => {
	test('sends invite calls to the data API and reads the converted count', async () => {
		const calls: string[] = [];
		const originalFetch = globalThis.fetch;
		globalThis.fetch = (async (url: string, init?: RequestInit) => {
			calls.push(`${url} ${init?.method ?? 'GET'}`);
			return { ok: true, json: async () => ({ invited: 1, converted: 1, used: 0 }) } as Response;
		}) as typeof fetch;
		try {
			process.env.API_BASE_URL = 'http://localhost:3793';
			const { recordInvite, referralStats } = await import('#lib/server/billing/referrals.js');
			await recordInvite(42, 7);
			expect(await referralStats(42)).toEqual({ invited: 1, converted: 1 });
			expect(calls.join(' ')).toContain('/referral/invite POST');
			expect(calls.join(' ')).not.toContain('/referral/convert');
		} finally {
			globalThis.fetch = originalFetch;
		}
	});
});

describe('login flow', () => {
	test('safeNext keeps only local paths', async () => {
		const { safeNext } = await import('#lib/server/auth/authFlow.js');
		expect(safeNext('/geo?x=1')).toBe('/geo?x=1');
		expect(safeNext('https://evil.example')).toBe('/');
		expect(safeNext('//evil.example')).toBe('/');
		expect(safeNext('/geo\nheader')).toBe('/');
	});
});
