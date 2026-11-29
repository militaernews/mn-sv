import { describe, expect, test } from 'bun:test';
import {
	parsePaymentPayload,
	paymentsFromUpdates,
	subscriptionStats
} from '../../src/lib/server/subscriptions.js';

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

describe('referral store', () => {
	test('records invites and conversions idempotently', async () => {
		const { recordInvite, recordConversion, referralStats } =
			await import('../../src/lib/server/referrals.js');
		process.env.MN_REFERRAL_FILE = '/tmp/opencode/mn-referrals-test.json';
		await recordInvite(1, 7);
		await recordInvite(1, 7);
		await recordConversion(1, 7);
		await recordInvite(2, 7); // referrer cannot invite themselves as visitor match
		expect(await referralStats(1)).toEqual({ invited: 1, converted: 1 });
	});
});

describe('database-backed referrals', () => {
	test('stats reflect invites and conversions', async () => {
		process.env.DATABASE_URL = '';
		const { recordInvite, recordConversion, referralStats } =
			await import('../../src/lib/server/referrals.js');
		const uid = Date.now();
		await recordInvite(uid, uid + 1);
		await recordConversion(uid, uid + 1);
		expect(await referralStats(uid)).toEqual({ invited: 1, converted: 1 });
	});
});
