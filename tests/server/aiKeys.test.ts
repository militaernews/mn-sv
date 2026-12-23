import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { startFakeDataApi, type FakeDataApi } from '../support/fakeDataApi.js';
import {
	decryptKey,
	encryptKey,
	keyFor,
	loadKeys,
	maskKey,
	removeKey,
	storeKey
} from '#lib/server/ai/keys.js';
import { AI_PROVIDERS, currentModel, providerMeta } from '#lib/ai/providers.js';

let api: FakeDataApi | undefined;

beforeEach(() => {
	process.env.SESSION_SECRET = 'unit-test-secret';
	api = startFakeDataApi(0);
	process.env.API_BASE_URL = api.url;
});

afterEach(() => {
	api?.stop(true);
	api = undefined;
	delete process.env.API_BASE_URL;
});

describe('key encryption', () => {
	test('round-trips and never stores the plaintext', () => {
		const plain = 'sk-or-v1-super-secret-value';
		const first = encryptKey(plain);
		const second = encryptKey(plain);
		expect(first).not.toBe(second); // a fresh IV each time
		expect(first).not.toContain(plain);
		expect(decryptKey(first)).toBe(plain);
		expect(decryptKey(second)).toBe(plain);
	});

	test('rejects a tampered payload', () => {
		const stored = encryptKey('sk-secret');
		const parts = stored.split('.');
		parts[3] = Buffer.from('tampered').toString('base64url');
		expect(() => decryptKey(parts.join('.'))).toThrow();
		expect(() => decryptKey('not-a-key')).toThrow();
	});

	test('rejects a payload from another secret', () => {
		const stored = encryptKey('sk-secret');
		process.env.SESSION_SECRET = 'a-different-secret';
		expect(() => decryptKey(stored)).toThrow();
	});

	test('masks all but a prefix and the last four characters', () => {
		expect(maskKey('sk-or-v1-abcdef123456')).toBe('sk-or-…3456');
		expect(maskKey('short')).toBe('…');
	});
});

describe('stored provider keys', () => {
	test('stores ciphertext with a hint and reads only the hint back', async () => {
		await storeKey('777', 'openrouter', 'sk-or-v1-secret-9876', 'google/gemini-3.1-pro');
		const summary = await loadKeys('777');
		expect(summary).toHaveLength(1);
		expect(summary[0]).toMatchObject({
			provider: 'openrouter',
			hint: 'sk-or-…9876',
			model: 'google/gemini-3.1-pro'
		});
		expect(JSON.stringify(summary)).not.toContain('secret-9876');

		const stored = api!.state.aiKeys.get('777:openrouter')!;
		expect(stored.key).not.toContain('secret');
		expect(stored.key.startsWith('v1.')).toBe(true);

		expect(await keyFor('777', 'openrouter')).toEqual({
			key: 'sk-or-v1-secret-9876',
			model: 'google/gemini-3.1-pro'
		});
	});

	test('keys are per account and per provider', async () => {
		await storeKey('777', 'openai', 'sk-openai-12345678', '');
		await storeKey('777', 'google', 'AIza-google-12345678', '');
		await storeKey('888', 'openai', 'sk-other-12345678', '');
		expect((await loadKeys('777')).map((row) => row.provider).toSorted()).toEqual([
			'google',
			'openai'
		]);
		expect(await keyFor('777', 'openrouter')).toBeNull();
		expect((await keyFor('888', 'openai'))?.key).toBe('sk-other-12345678');
	});

	test('replacing a key keeps one row per provider', async () => {
		await storeKey('777', 'openai', 'sk-first-key-1111', 'gpt-4o');
		await storeKey('777', 'openai', 'sk-second-key-2222', 'gpt-4o-mini');
		const summary = await loadKeys('777');
		expect(summary).toHaveLength(1);
		expect(summary[0].hint).toBe('sk-sec…2222');
		expect((await keyFor('777', 'openai'))?.key).toBe('sk-second-key-2222');
	});

	test('a starting model that was switched off is replaced, a chosen one is kept', async () => {
		await storeKey('777', 'anthropic', 'sk-ant-1234567890', 'claude-sonnet-4-5');
		await storeKey('777', 'openai', 'sk-openai-12345678', 'gpt-4o-mini');
		const current = providerMeta('anthropic')!.defaultModel;
		expect((await keyFor('777', 'anthropic'))?.model).toBe(current);
		const models = (await loadKeys('777')).map(({ provider, model }) => [provider, model]);
		expect(Object.fromEntries(models)).toEqual({ anthropic: current, openai: 'gpt-4o-mini' });
		for (const { id, defaultModel } of AI_PROVIDERS)
			expect(currentModel(id, defaultModel)).toBe(defaultModel);
	});

	test('removing a key deletes it', async () => {
		await storeKey('777', 'anthropic', 'sk-ant-1234567890', '');
		await removeKey('777', 'anthropic');
		expect(await loadKeys('777')).toEqual([]);
		expect(await keyFor('777', 'anthropic')).toBeNull();
	});

	test('without a data API nothing is stored and nothing is listed', async () => {
		process.env.API_BASE_URL = '';
		expect(await loadKeys('777')).toEqual([]);
		await expect(storeKey('777', 'openai', 'sk-key-1234567890', '')).rejects.toThrow();
	});
});
