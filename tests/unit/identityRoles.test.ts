import { describe, expect, test } from 'bun:test';
import { uidForSubject } from '../../frontend/src/lib/server/auth/access.js';
import { roleSubject } from '../../frontend/src/lib/server/data/dataApi.js';
import { fallbackRole } from '../../frontend/src/lib/server/auth/identityGrants.js';
import { hasRole } from '../../frontend/src/lib/server/auth/roles.js';

describe('identity roles', () => {
	test('both providers get stable, distinct role subjects', () => {
		expect(roleSubject({ provider: 'google', sub: '123', email: 'User@Example.com' })).toBe(
			'email:user@example.com'
		);
		expect(roleSubject({ provider: 'google', sub: '123' })).toBe('google:123');
		expect(roleSubject({ provider: 'telegram', sub: '703453307' })).toBe('tg:703453307');
	});

	test('fallback grants survive an unavailable data API', () => {
		expect(fallbackRole('email:pentexnyx.dev@gmail.com')).toBe('admin');
		expect(fallbackRole('email:militaernews69@gmail.com')).toBe('editor');
		expect(fallbackRole('tg:703453307')).toBe('admin');
		expect(fallbackRole('google:113264650415961021191')).toBe('admin');
		expect(fallbackRole('email:someone@example.com')).toBeNull();
	});

	test('role subjects map to stable numeric uids', () => {
		const subject = 'email:user@example.com';
		expect(uidForSubject(subject)).toBe(uidForSubject(subject.toUpperCase()));
		expect(uidForSubject(subject)).not.toBe(uidForSubject('tg:703453307'));
	});

	test('a granted role upgrades a lower pass but never downgrades a higher one', () => {
		expect(hasRole('pro', 'editor')).toBe(false);
		expect(hasRole('editor', 'editor')).toBe(true);
		expect(hasRole('admin', 'editor')).toBe(true);
	});
});
