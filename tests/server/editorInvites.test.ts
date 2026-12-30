import { afterEach, describe, expect, test } from 'bun:test';
import { BackendError } from '#lib/server/core/backend.js';
import { inviteFromApi } from '#lib/server/data/dataApi.js';

const originalFetch = globalThis.fetch;
const savedBase = process.env.API_BASE_URL;
afterEach(() => {
	globalThis.fetch = originalFetch;
	if (savedBase === undefined) delete process.env.API_BASE_URL;
	else process.env.API_BASE_URL = savedBase;
});

describe('inviteFromApi', () => {
	test('turns the data API seconds into milliseconds', () => {
		const invite = inviteFromApi({
			telegramId: 1,
			createdBy: 2,
			createdAt: 1_796_000_000,
			expiresAt: 1_796_604_800,
			usedAt: null,
			revokedAt: 1_796_100_000
		});
		expect(invite.createdAt).toBe(1_796_000_000_000);
		expect(new Date(invite.expiresAt).getUTCFullYear()).toBe(2026);
		expect(invite.usedAt).toBeNull();
		expect(invite.revokedAt).toBe(1_796_100_000_000);
	});

	test('a missing invite is null, an outage throws', async () => {
		process.env.API_BASE_URL = 'http://data.test';
		const { getEditorInvite, redeemEditorInvite } = await import('#lib/server/data/dataApi.js');
		globalThis.fetch = (async () =>
			Response.json({ error: 'not found' }, { status: 404 })) as unknown as typeof fetch;
		expect(await getEditorInvite('abcdefgh')).toBeNull();

		globalThis.fetch = (async () =>
			Response.json({ error: 'down' }, { status: 500 })) as unknown as typeof fetch;
		await expect(getEditorInvite('abcdefgh')).rejects.toBeInstanceOf(BackendError);

		globalThis.fetch = (async () =>
			Response.json({ error: 'invite unavailable' }, { status: 409 })) as unknown as typeof fetch;
		expect(await redeemEditorInvite('abcdefgh', 42)).toBe(false);
		globalThis.fetch = (async () =>
			Response.json({ error: 'down' }, { status: 500 })) as unknown as typeof fetch;
		await expect(redeemEditorInvite('abcdefgh', 42)).rejects.toBeInstanceOf(BackendError);
	});
});
