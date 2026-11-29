import { afterEach, describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { isAdmin, verifyTelegram } from '../../src/lib/server/tg.js';

const token = 'test-bot-token';
const originalToken = process.env.TELEGRAM_BOT_TOKEN;
const originalAdmins = process.env.ADMIN_TELEGRAM_IDS;

afterEach(() => {
	if (originalToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
	else process.env.TELEGRAM_BOT_TOKEN = originalToken;
	if (originalAdmins === undefined) delete process.env.ADMIN_TELEGRAM_IDS;
	else process.env.ADMIN_TELEGRAM_IDS = originalAdmins;
});

function signedInitData(userId = 42, overrides: Record<string, string> = {}) {
	const params = new URLSearchParams({
		auth_date: '1',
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

	test('requires a bot token', () => {
		delete process.env.TELEGRAM_BOT_TOKEN;
		expect(verifyTelegram(signedInitData())).toBeNull();
	});

	test('admin ids accept comma separated values', () => {
		process.env.ADMIN_TELEGRAM_IDS = '42, 7';
		expect(isAdmin(42)).toBe(true);
		expect(isAdmin(7)).toBe(true);
		expect(isAdmin(8)).toBe(false);
	});
});
