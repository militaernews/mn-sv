import { describe, expect, test } from 'bun:test';
import { providerOfKey } from '#lib/ai/providers.js';
import { giftCodeIn, giftProblem } from '#lib/gift.js';
import { nextSteps, passShare, type AccountState } from '#lib/profile/steps.js';

const now = Date.UTC(2026, 11, 22, 12);
const day = 86_400_000;
const account = (changes: Partial<AccountState> = {}): AccountState => ({
	plan: 'pro',
	provider: 'telegram',
	exp: now + 20 * day,
	daily: { remaining: 12 },
	referral: { url: 'https://example.org/invite/1', converted: 4, goal: 10, eligible: true },
	...changes
});

describe('what is worth doing next', () => {
	test('a running pass leaves only the invites', () => {
		expect(nextSteps(account(), now)).toEqual(['invite']);
	});

	test('an empty limit and a pass that ends come first', () => {
		expect(nextSteps(account({ exp: now + 2 * day, daily: { remaining: 0 } }), now)).toEqual([
			'limit',
			'renew',
			'invite'
		]);
		expect(nextSteps(account({ exp: now - day }), now)).not.toContain('renew');
	});

	test('without a pass, Google learns that passes belong to Telegram accounts', () => {
		const free = { plan: 'free', exp: 0, daily: null };
		expect(nextSteps(account(free), now)).toEqual(['pass', 'invite']);
		expect(nextSteps(account({ ...free, provider: 'google' }), now)[0]).toBe('telegram');
	});

	test('nothing for roles that have everything, or once the reward is earned', () => {
		const referral = { url: 'x', converted: 10, goal: 10, eligible: true };
		expect(nextSteps(account({ referral }), now)).toEqual([]);
		expect(
			nextSteps(
				account({ plan: 'editor', daily: null, referral: { ...referral, eligible: false } }),
				now
			)
		).toEqual([]);
	});

	test('the ring shows a share of 30 days and never more', () => {
		expect(passShare(now + 15 * day, now)).toBe(0.5);
		expect(passShare(now + 90 * day, now)).toBe(1);
		expect(passShare(now - day, now)).toBe(0);
	});
});

describe('gift codes', () => {
	test('finds the code in a pasted link', () => {
		expect(giftCodeIn('  WINTER-26 ')).toBe('WINTER-26');
		expect(giftCodeIn('https://example.org/gift/WINTER-26?x=1')).toBe('WINTER-26');
		expect(giftCodeIn('example.org/gift/WINTER-26')).toBe('WINTER-26');
	});

	test('refuses what the server would refuse', () => {
		for (const text of ['', 'abc', 'two words', 'a'.repeat(65), 'https://example.org/'])
			expect(giftCodeIn(text)).toBeNull();
	});

	test('names the reason for every answer', () => {
		expect(giftProblem(401)).toBe('signin');
		expect(giftProblem(429)).toBe('busy');
		expect(giftProblem(409, 'claimed')).toBe('claimed');
		expect(giftProblem(409, 'not-started')).toBe('not-started');
		expect(giftProblem(409, 'toString')).toBe('unknown');
		expect(giftProblem(500)).toBe('offline');
	});
});

describe('AI provider keys', () => {
	test('recognises whose key was pasted', () => {
		expect(providerOfKey('sk-or-v1-abc')).toBe('openrouter');
		expect(providerOfKey('sk-ant-api03-abc')).toBe('anthropic');
		expect(providerOfKey(' AIzaSyAbc')).toBe('google');
		expect(providerOfKey('sk-proj-abc')).toBe('openai');
		expect(providerOfKey('hello')).toBeUndefined();
	});
});
