import { describe, expect, test } from 'bun:test';
import {
	parsePaymentPayload,
	paymentsFromUpdates,
	subscriptionStats
} from '../../frontend/src/lib/server/billing/subscriptions.js';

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
		expect(stats.stars).toBe(200 + 200 + 500 + 200 + 200);
		expect(stats.expiring7d).toBe(1);
		expect(stats.new7d).toBe(2);
	});

	test('extracts payments from Telegram updates without consuming them', () => {
		const payments = paymentsFromUpdates({
			result: [
				{
					message: {
						date: 1_764_320_000,
						successful_payment: { invoice_payload: 'mn:max:5', total_amount: 500 }
					}
				},
				{ message: { text: 'hello' } }
			]
		});
		expect(payments).toHaveLength(1);
		expect(payments[0].payload).toBe('mn:max:5');
	});
});

describe('referral API', () => {
	test('sends invite and conversion calls to the data API', async () => {
		const calls: string[] = [];
		const originalFetch = globalThis.fetch;
		globalThis.fetch = (async (url: string, init?: RequestInit) => {
			calls.push(`${url} ${init?.method ?? 'GET'}`);
			return { ok: true, json: async () => ({ invited: 1, converted: 1, used: 0 }) } as Response;
		}) as typeof fetch;
		try {
			process.env.API_BASE_URL = 'http://localhost:3793';
			const { recordInvite, recordConversion, referralStats } =
				await import('../../frontend/src/lib/server/billing/referrals.js');
			await recordInvite(42, 7);
			await recordConversion(42, 7);
			expect(await referralStats(42)).toEqual({ invited: 1, converted: 1 });
			expect(calls.join(' ')).toContain('/referral/invite POST');
			expect(calls.join(' ')).toContain('/referral/convert POST');
		} finally {
			globalThis.fetch = originalFetch;
		}
	});
});

describe('login flow', () => {
	test('safeNext keeps only local paths', async () => {
		const { safeNext } = await import('../../frontend/src/lib/server/auth/authFlow.js');
		expect(safeNext('/geo?x=1')).toBe('/geo?x=1');
		expect(safeNext('https://evil.example')).toBe('/');
		expect(safeNext('//evil.example')).toBe('/');
		expect(safeNext('/geo\nheader')).toBe('/');
	});
});
