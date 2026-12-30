import { describe, expect, test } from 'bun:test';
import {
	LIMIT_RESET_PAYLOAD,
	isPushEndpoint,
	isPushSubscription,
	limitResetRecipients,
	pushWelcome
} from '#lib/server/push/push.js';

const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };

describe('push subscriptions', () => {
	test('accept the browsers’ push services', () => {
		for (const endpoint of [
			'https://fcm.googleapis.com/fcm/send/abc:def',
			'https://updates.push.services.mozilla.com/wpush/v2/abc',
			'https://web.push.apple.com/QGx',
			'https://wns2-db5p.notify.windows.com/w/?token=abc'
		]) {
			expect(isPushEndpoint(endpoint)).toBe(true);
			expect(isPushSubscription({ endpoint, ...keys })).toBe(true);
		}
	});

	test('refuse any other host, so the server never posts to arbitrary URLs', () => {
		for (const endpoint of [
			'http://fcm.googleapis.com/fcm/send/abc',
			'https://127.0.0.1/hook',
			'https://localhost/hook',
			'https://169.254.169.254/latest/meta-data',
			'https://fcm.googleapis.com.evil.example/x',
			'https://evilnotify.windows.com/x',
			'https://user:pass@fcm.googleapis.com/x',
			'https://fcm.googleapis.com:8443/x',
			'file:///etc/passwd',
			'not a url'
		]) {
			expect(isPushEndpoint(endpoint)).toBe(false);
		}
	});

	test('only Pro subscriptions get the daily limit reminder', () => {
		const rows = [
			{
				endpoint: 'https://fcm.googleapis.com/fcm/send/a',
				p256dh: keys.p256dh,
				auth: keys.auth,
				plan: 'pro'
			},
			{
				endpoint: 'https://fcm.googleapis.com/fcm/send/b',
				p256dh: keys.p256dh,
				auth: keys.auth,
				plan: 'max'
			},
			{
				endpoint: 'https://fcm.googleapis.com/fcm/send/c',
				p256dh: keys.p256dh,
				auth: keys.auth,
				plan: 'editor'
			},
			{
				endpoint: 'https://fcm.googleapis.com/fcm/send/d',
				p256dh: keys.p256dh,
				auth: keys.auth,
				plan: 'admin'
			},
			{
				endpoint: 'https://fcm.googleapis.com/fcm/send/e',
				p256dh: keys.p256dh,
				auth: keys.auth,
				plan: 'free'
			}
		];
		expect(limitResetRecipients(rows).map((row) => row.plan)).toEqual(['pro']);
		expect(LIMIT_RESET_PAYLOAD.title).toContain('Pro');
		expect(LIMIT_RESET_PAYLOAD.body).toContain('24 hours');
	});

	test('the welcome notification promises only the daily Pro reminder', () => {
		expect(pushWelcome('pro').body).toContain('daily reminder for Pro');
		expect(pushWelcome('max').body).toContain('nothing to send for your plan');
		expect(pushWelcome('admin').body).toContain('nothing to send for your plan');
	});

	test('refuse malformed keys', () => {
		const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
		expect(isPushSubscription({ endpoint, p256dh: '', auth: keys.auth })).toBe(false);
		expect(isPushSubscription({ endpoint, p256dh: keys.p256dh, auth: 'x y' })).toBe(false);
	});
});
