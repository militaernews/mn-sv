import { afterEach, describe, expect, test } from 'bun:test';
import { accessEnds, inviteCodeIn, inviteInLink, inviteState } from '#lib/arrival/invite.js';
import { signInFromTelegram } from '#lib/login/miniApp.js';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 22);

describe('where an invite stands', () => {
	const open = {
		available: true,
		expiresAt: now + 7 * DAY,
		needsLogin: false,
		wrongProvider: false,
		wrongUser: false
	};
	const at = (change: Partial<typeof open>, role = 'free', accepted = false) =>
		inviteState({ ...open, ...change }, { accepted, role: role as 'free', now });

	test('is ready for the invited account only', () => {
		expect(at({})).toBe('ready');
		expect(at({ needsLogin: true })).toBe('signin');
		expect(at({ wrongUser: true })).toBe('other');
		// A Google account is always the wrong one, too; the provider is what helps.
		expect(at({ wrongProvider: true, wrongUser: true })).toBe('google');
	});

	test('says it is over before it asks anybody to sign in', () => {
		expect(at({ available: false, needsLogin: true })).toBe('closed');
		expect(at({ available: false, expiresAt: now, needsLogin: true })).toBe('expired');
	});

	test('welcomes, and later knows who accepted it', () => {
		expect(at({ available: false }, 'editor', true)).toBe('welcome');
		expect(at({ available: false }, 'editor')).toBe('active');
		// Somebody else's access has nothing to do with this invite.
		expect(at({ available: false, wrongUser: true }, 'admin')).toBe('closed');
		expect(at({ available: false }, 'pro')).toBe('closed');
	});
});

test('the access ends with the invite, after 30 days at the latest', () => {
	expect(accessEnds(now + 7 * DAY, now)).toBe(now + 7 * DAY);
	expect(accessEnds(now + 90 * DAY, now)).toBe(now + 30 * DAY);
});

describe('the code of an invite', () => {
	test('is found in a pasted link', () => {
		expect(inviteInLink('https://example.org/invite/AbC_12-x?utm=1')).toBe('AbC_12-x');
		expect(inviteInLink('Look: https://example.org/invite/4242.')).toBe('4242');
		expect(inviteInLink('https://example.org/gift/AbC_12-x')).toBeNull();
		expect(inviteInLink(`/invite/${'a'.repeat(65)}`)).toBeNull();
	});

	test('may be typed on its own', () => {
		expect(inviteCodeIn('  AbC_12-x ')).toBe('AbC_12-x');
		expect(inviteCodeIn('4242')).toBe('4242');
		for (const wrong of ['', 'short', 'two words here', 'https://example.org/'])
			expect(inviteCodeIn(wrong)).toBeNull();
	});
});

describe('signing in from Telegram', () => {
	const { fetch } = globalThis;
	const asTelegram = (initData: string, answer: () => Promise<Response>) => {
		Object.assign(globalThis, {
			window: { Telegram: { WebApp: { initData } } },
			fetch: answer
		});
	};
	afterEach(() => {
		Object.assign(globalThis, { fetch });
		Reflect.deleteProperty(globalThis, 'window');
	});
	const status = (code: number) => async () => new Response('{}', { status: code });

	test('tells a refusal from a server that does not answer', async () => {
		asTelegram('signed', status(200));
		expect(await signInFromTelegram()).toBe('done');
		asTelegram('signed', status(401));
		expect(await signInFromTelegram()).toBe('refused');
		asTelegram('signed', status(502));
		expect(await signInFromTelegram()).toBe('offline');
		asTelegram('signed', () => Promise.reject(new TypeError('offline')));
		expect(await signInFromTelegram()).toBe('offline');
	});

	test('does not ask without launch data', async () => {
		let asked = false;
		asTelegram('', async () => ((asked = true), new Response()));
		expect(await signInFromTelegram()).toBe('outside');
		expect(asked).toBe(false);
	});
});
