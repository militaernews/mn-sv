import { describe, expect, test } from 'bun:test';
import { providerOfKey } from '#lib/ai/providers.js';
import { botGiftLink, giftCodeIn, giftProblem } from '#lib/gift.js';
import { endsIn, nextSteps, passShare, type AccountState } from '#lib/profile/steps.js';

const now = Date.UTC(2026, 11, 22, 12);
const day = 86_400_000;
const account = (changes: Partial<AccountState> = {}): AccountState => ({
	plan: 'pro',
	provider: 'telegram',
	exp: now + 20 * day,
	daily: { remaining: 12 },
	...changes
});

describe('what the account needs', () => {
	test('nothing while the pass runs and uses are left', () => {
		expect(nextSteps(account(), now)).toEqual([]);
		expect(nextSteps(account({ plan: 'editor', daily: null }), now)).toEqual([]);
	});

	test('an empty limit comes before a pass that ends', () => {
		const late = account({ exp: now + 2 * day, daily: { remaining: 0 } });
		expect(nextSteps(late, now)).toEqual(['limit', 'renew']);
		expect(nextSteps(account({ exp: now - day }), now)).toEqual([]);
	});

	test('without a pass, Google learns that passes belong to Telegram accounts', () => {
		const free = { plan: 'free', exp: 0, daily: null };
		expect(nextSteps(account(free), now)).toEqual([]);
		expect(nextSteps(account({ ...free, provider: 'google' }), now)).toEqual(['telegram']);
	});

	test('says when a pass ends in days, close to the end in hours', () => {
		expect(endsIn(now + 2.4 * day, 'en', now)).toBe('in 3 days');
		expect(endsIn(now + 1.5 * day, 'en', now)).toBe('in 36 hours');
		expect(endsIn(now + 60_000, 'de', now)).toBe('in 1 Stunde');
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

	test('leads to the bot unless Telegram would cut the code off', () => {
		expect(botGiftLink('WINTER-26')).toBe('https://t.me/MilitaerBot?start=gift_WINTER-26');
		expect(botGiftLink('a'.repeat(59))).toEndWith('a');
		expect(botGiftLink('a'.repeat(60))).toBeNull();
		expect(botGiftLink('two words')).toBeNull();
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
