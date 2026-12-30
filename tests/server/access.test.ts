import { describe, expect, test } from 'bun:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { signedAccess, usageOf, verifyAccess } from '#lib/server/auth/access.js';
import { normalizeUsageAt } from '#lib/server/data/dataApi.js';

process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token';
const usageDir = mkdtempSync(join(tmpdir(), 'mn-access-'));
process.env.MN_USAGE_FILE = join(usageDir, 'usage.json');

describe('app access', () => {
	test('signed passes verify and tampering is rejected', () => {
		const token = signedAccess({ uid: 7, plan: 'max', exp: Date.now() + 60_000 });
		expect(verifyAccess(token)?.plan).toBe('max');
		expect(verifyAccess(`${token}x`)).toBeNull();
		expect(verifyAccess('bad.token')).toBeNull();
		expect(
			verifyAccess(signedAccess({ uid: 7, plan: 'free', exp: Date.now() + 60_000 }))
		).toBeNull();
		expect(verifyAccess(signedAccess({ uid: 7, plan: 'pro', exp: Date.now() - 1 }))).toBeNull();
	});

	test('usage timestamps from the data API in seconds become milliseconds', () => {
		expect(normalizeUsageAt(1_800_000_000)).toBe(1_800_000_000_000);
		expect(normalizeUsageAt(1_800_000_000_000)).toBe(1_800_000_000_000);
		expect(normalizeUsageAt(0)).toBe(0);
	});

	test('max and admin are unlimited, pro has a daily cap', async () => {
		const max = await usageOf({ uid: 1, plan: 'max', exp: Date.now() + 60_000 });
		const admin = await usageOf({ uid: 2, plan: 'admin', exp: Date.now() + 60_000 });
		const pro = await usageOf({ uid: 3, plan: 'pro', exp: Date.now() + 60_000 });
		expect(max.unlimited && admin.unlimited).toBe(true);
		expect(pro.unlimited).toBe(false);
		expect(pro.limit).toBeGreaterThan(0);
	});
});
