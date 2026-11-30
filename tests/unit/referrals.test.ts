import { afterEach, describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { signedAccess } from '../../frontend/src/lib/server/auth/access.js';
import { referralId } from '../../frontend/src/lib/server/billing/referrals.js';

const savedToken = process.env.TELEGRAM_BOT_TOKEN;
process.env.TELEGRAM_BOT_TOKEN = 'referral-test-token';

function sessionCookie(sub: string, provider: 'telegram' | 'google') {
	const body = Buffer.from(
		JSON.stringify({ sub, name: 'Test', provider, exp: Date.now() + 60_000 })
	).toString('base64url');
	const sig = createHmac('sha256', 'referral-test-token').update(body).digest('base64url');
	return `${body}.${sig}`;
}

function cookies(values: Record<string, string> = {}) {
	return {
		get: (key: string) => values[key] ?? null,
		set() {},
		delete() {}
	} as never;
}

afterEach(() => {
	if (savedToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
	else process.env.TELEGRAM_BOT_TOKEN = savedToken;
	process.env.TELEGRAM_BOT_TOKEN = 'referral-test-token';
});

describe('referral identity', () => {
	test('anonymous visitors have no invite id', () => {
		expect(referralId(cookies())).toBeNull();
	});

	test('Telegram sessions use their numeric user id', () => {
		const jar = cookies({ 'mn-session': sessionCookie('12345', 'telegram') });
		expect(referralId(jar)).toBe(12345);
	});

	test('Google sessions get a stable numeric id', () => {
		const jar = cookies({ 'mn-session': sessionCookie('google-sub-1', 'google') });
		const first = referralId(jar);
		expect(first).toBeGreaterThan(0);
		expect(referralId(jar)).toBe(first);
		const other = cookies({ 'mn-session': sessionCookie('google-sub-2', 'google') });
		expect(referralId(other)).not.toBe(first);
	});

	test('a paid pass takes precedence over the session', () => {
		const jar = cookies({
			'mn-session': sessionCookie('google-sub-1', 'google'),
			'mn-access': signedAccess({ uid: 777, plan: 'pro', exp: Date.now() + 60_000 })
		});
		expect(referralId(jar)).toBe(777);
	});
});
