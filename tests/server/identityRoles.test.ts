import { describe, expect, test } from 'bun:test';
import { accountUid } from '#lib/server/auth/access.js';
import { roleSubject } from '#lib/server/data/dataApi.js';
import { fallbackRole, grantHash } from '#lib/server/auth/identityGrants.js';
import { hasRole } from '#lib/server/auth/roles.js';

describe('identity roles', () => {
	test('both providers get stable, distinct role subjects', () => {
		expect(roleSubject({ provider: 'google', sub: '123', email: 'User@Example.com' })).toBe(
			'email:user@example.com'
		);
		expect(roleSubject({ provider: 'google', sub: '123' })).toBe('google:123');
		expect(roleSubject({ provider: 'telegram', sub: '1000001' })).toBe('tg:1000001');
	});

	test('fallback grants survive an unavailable data API', () => {
		const before = process.env.FALLBACK_ROLE_GRANTS;
		process.env.FALLBACK_ROLE_GRANTS = [
			`${grantHash('email:admin@example.com')}:admin`,
			`${grantHash('tg:1000002')}:editor`,
			`${grantHash('tg:1000003')}:owner`
		].join(',');
		try {
			expect(fallbackRole('email:Admin@Example.com ')).toBe('admin');
			expect(fallbackRole('tg:1000002')).toBe('editor');
			expect(fallbackRole('tg:1000003')).toBeNull();
			expect(fallbackRole('email:someone@example.com')).toBeNull();
		} finally {
			if (before === undefined) delete process.env.FALLBACK_ROLE_GRANTS;
			else process.env.FALLBACK_ROLE_GRANTS = before;
		}
	});

	test('accounts map to stable positive numeric uids', () => {
		expect(accountUid({ provider: 'telegram', sub: '1000001' })).toBe(1000001);
		const first = accountUid({ provider: 'google', sub: 'google-sub-1' });
		expect(first).toBeGreaterThan(0);
		expect(accountUid({ provider: 'google', sub: 'google-sub-1' })).toBe(first);
		expect(accountUid({ provider: 'google', sub: 'google-sub-2' })).not.toBe(first);
		expect(accountUid({ provider: 'google', sub: '1000001' })).not.toBe(1000001);
		// Malformed Telegram subjects still get a stable positive id.
		expect(accountUid({ provider: 'telegram', sub: 'not-a-number' })).toBeGreaterThan(0);
	});

	test('a granted role upgrades a lower pass but never downgrades a higher one', () => {
		expect(hasRole('pro', 'editor')).toBe(false);
		expect(hasRole('editor', 'editor')).toBe(true);
		expect(hasRole('admin', 'editor')).toBe(true);
	});
});
