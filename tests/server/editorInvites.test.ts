import { describe, expect, test } from 'bun:test';
import { inviteFromApi } from '#lib/server/data/dataApi.js';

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
});
