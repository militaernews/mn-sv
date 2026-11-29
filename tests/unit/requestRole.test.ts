import { afterEach, describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import {
	isAdminRequest,
	isBrandRequest,
	requestRole,
	signedAccess
} from '../../src/lib/server/access.js';

const savedToken = process.env.TELEGRAM_BOT_TOKEN;
const savedAdmins = process.env.ADMIN_TELEGRAM_IDS;
process.env.TELEGRAM_BOT_TOKEN = 'request-role-token';
process.env.ADMIN_TELEGRAM_IDS = '42';

function cookies(values: Record<string, string> = {}) {
	return {
		get: (key: string) => values[key] ?? null,
		set() {},
		delete() {}
	} as never;
}

function initData(uid: number) {
	const params = new URLSearchParams({ auth_date: '1', user: JSON.stringify({ id: uid }) });
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
	const secret = createHmac('sha256', 'WebAppData').update('request-role-token').digest();
	params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
	return params.toString();
}

afterEach(() => {
	if (savedToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
	else process.env.TELEGRAM_BOT_TOKEN = savedToken;
	if (savedAdmins === undefined) delete process.env.ADMIN_TELEGRAM_IDS;
	else process.env.ADMIN_TELEGRAM_IDS = savedAdmins;
	process.env.TELEGRAM_BOT_TOKEN = 'request-role-token';
	process.env.ADMIN_TELEGRAM_IDS = '42';
});

describe('request role resolution', () => {
	test('an access cookie defines the effective role', () => {
		for (const plan of ['admin', 'editor', 'max', 'pro'] as const) {
			const jar = cookies({
				'mn-access': signedAccess({ uid: 1, plan, exp: Date.now() + 60_000 })
			});
			expect(requestRole(new Request('http://x'), jar)).toBe(plan);
		}
	});

	test('Telegram init data can grant admin without a cookie', () => {
		const request = new Request('http://x', {
			headers: { 'x-telegram-init-data': initData(42) }
		});
		expect(requestRole(request, cookies())).toBe('admin');
		expect(isAdminRequest(request, cookies())).toBe(true);
		expect(isBrandRequest(request, cookies())).toBe(true);
	});

	test('init data from a non-admin is not trusted', () => {
		const request = new Request('http://x', {
			headers: { 'x-telegram-init-data': initData(7) }
		});
		expect(requestRole(request, cookies())).toBe('free');
		expect(isAdminRequest(request, cookies())).toBe(false);
		expect(isBrandRequest(request, cookies())).toBe(false);
	});

	test('a forged init-data hash is rejected', () => {
		const request = new Request('http://x', {
			headers: { 'x-telegram-init-data': 'user=%7B%22id%22%3A42%7D&hash=bad' }
		});
		expect(requestRole(request, cookies())).toBe('free');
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
