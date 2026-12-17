import { afterEach, describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { verifyTelegram } from '#lib/server/auth/tg.js';

const token = 'test-bot-token';
const originalToken = process.env.TELEGRAM_BOT_TOKEN;

afterEach(() => {
	if (originalToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
	else process.env.TELEGRAM_BOT_TOKEN = originalToken;
});

function signedInitData(userId = 42, overrides: Record<string, string> = {}) {
	const params = new URLSearchParams({
		auth_date: String(Math.floor(Date.now() / 1000)),
		user: JSON.stringify({ id: userId, first_name: 'A' }),
		...overrides
	});
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
	const secret = createHmac('sha256', 'WebAppData').update(token).digest();
	params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
	return params.toString();
}

describe('Telegram server auth', () => {
	test('verifies WebApp init data and returns the user id', () => {
		process.env.TELEGRAM_BOT_TOKEN = token;
		expect(verifyTelegram(signedInitData())).toBe(42);
	});

	test('rejects tampered, missing and invalid init data', () => {
		process.env.TELEGRAM_BOT_TOKEN = token;
		// Change a signed value without updating the hash.
		const tampered = signedInitData().replace('first_name', 'last_name');
		expect(verifyTelegram(tampered)).toBeNull();
		expect(verifyTelegram('')).toBeNull();
		expect(verifyTelegram('hash=deadbeef')).toBeNull();
	});

	test('refuses launch data older than a day', () => {
		process.env.TELEGRAM_BOT_TOKEN = token;
		const old = String(Math.floor(Date.now() / 1000) - 2 * 86_400);
		expect(verifyTelegram(signedInitData(42, { auth_date: old }))).toBeNull();
		expect(verifyTelegram(signedInitData(42, { auth_date: 'soon' }))).toBeNull();
		const recent = String(Math.floor(Date.now() / 1000) - 3_600);
		expect(verifyTelegram(signedInitData(42, { auth_date: recent }))).toBe(42);
	});

	test('requires a bot token', () => {
		delete process.env.TELEGRAM_BOT_TOKEN;
		expect(verifyTelegram(signedInitData())).toBeNull();
	});
});
