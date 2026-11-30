import { describe, expect, test } from 'bun:test';
import {
	isAdminRequest,
	isBrandRequest,
	requestRole,
	signedAccess
} from '../../frontend/src/lib/server/auth/access.js';

const savedToken = process.env.TELEGRAM_BOT_TOKEN;
process.env.TELEGRAM_BOT_TOKEN = 'request-role-token';

function cookies(values: Record<string, string> = {}) {
	return {
		get: (key: string) => values[key] ?? null,
		set() {},
		delete() {}
	} as never;
}

describe('request role resolution', () => {
	test('an access cookie defines the effective role', () => {
		for (const plan of ['admin', 'editor', 'max', 'pro'] as const) {
			const jar = cookies({
				'mn-access': signedAccess({ uid: 1, plan, exp: Date.now() + 60_000 })
			});
			expect(requestRole(new Request('http://x'), jar)).toBe(plan);
		}
	});

	test('a bare Telegram header no longer grants admin', () => {
		const request = new Request('http://x', {
			headers: { 'x-telegram-init-data': 'user=%7B%22id%22%3A42%7D&hash=bad' }
		});
		expect(requestRole(request, cookies())).toBe('free');
		expect(isAdminRequest(request, cookies())).toBe(false);
		expect(isBrandRequest(request, cookies())).toBe(false);
	});

	test('brand tools follow the role hierarchy', () => {
		for (const [plan, brand, admin] of [
			['admin', true, true],
			['editor', true, false],
			['max', true, false],
			['pro', false, false],
			['free', false, false]
		] as const) {
			const jar = cookies({
				'mn-access': signedAccess({ uid: 1, plan, exp: Date.now() + 60_000 })
			});
			const request = new Request('http://x');
			expect(isBrandRequest(request, jar), `${plan} brand`).toBe(brand);
			expect(isAdminRequest(request, jar), `${plan} admin`).toBe(admin);
		}
	});

	test('an expired pass grants no role', () => {
		const jar = cookies({
			'mn-access': signedAccess({ uid: 1, plan: 'admin', exp: Date.now() - 1 })
		});
		expect(requestRole(new Request('http://x'), jar)).toBe('free');
	});
});

if (savedToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
else process.env.TELEGRAM_BOT_TOKEN = savedToken;
