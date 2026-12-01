import { describe, expect, test } from 'bun:test';
import { hasRole, roleLabel } from '#lib/server/auth/roles.js';

describe('role hierarchy', () => {
	test('roles are ordered admin > editor > max > pro > free', () => {
		expect(hasRole('admin', 'admin')).toBe(true);
		expect(hasRole('editor', 'admin')).toBe(false);
		expect(hasRole('editor', 'max')).toBe(true);
		expect(hasRole('max', 'editor')).toBe(false);
		expect(hasRole('pro', 'pro')).toBe(true);
		expect(hasRole('free', 'pro')).toBe(false);
	});

	test('unknown or missing roles are treated as unauthorized', () => {
		expect(hasRole(null, 'free')).toBe(false);
		expect(hasRole('hacker', 'free')).toBe(false);
		expect(hasRole('', 'free')).toBe(false);
		expect(hasRole('toString', 'free')).toBe(false);
	});

	test('roles have human-readable labels', () => {
		expect(roleLabel('editor')).toBe('Redakteur');
		expect(roleLabel('admin')).toBe('Admin');
		expect(roleLabel('pro')).toBe('Pro');
		expect(roleLabel(undefined)).toBe('Gast');
	});
});
