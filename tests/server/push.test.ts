import { describe, expect, test } from 'bun:test';
import { isPushEndpoint, isPushSubscription } from '#lib/server/push/push.js';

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

	test('refuse malformed keys', () => {
		const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
		expect(isPushSubscription({ endpoint, p256dh: '', auth: keys.auth })).toBe(false);
		expect(isPushSubscription({ endpoint, p256dh: keys.p256dh, auth: 'x y' })).toBe(false);
	});
});
