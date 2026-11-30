import { describe, expect, test } from 'bun:test';
import {
	canManageUsers,
	canUseBrandTools,
	canViewTelemetry,
	hasRole,
	isUnlimited,
	roleLabel
} from '../../frontend/src/lib/server/auth/roles.js';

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
	});

	test('admins, editors and Max have unlimited usage and brand tools', () => {
		for (const role of ['admin', 'editor', 'max']) {
			expect(isUnlimited(role)).toBe(true);
			expect(canUseBrandTools(role)).toBe(true);
		}
		for (const role of ['pro', 'free']) {
			expect(isUnlimited(role)).toBe(false);
			expect(canUseBrandTools(role)).toBe(false);
		}
	});

	test('only admins see telemetry and manage users', () => {
		expect(canViewTelemetry('admin')).toBe(true);
		expect(canManageUsers('admin')).toBe(true);
		for (const role of ['editor', 'max', 'pro', 'free']) {
			expect(canViewTelemetry(role)).toBe(false);
			expect(canManageUsers(role)).toBe(false);
		}
	});

	test('roles have human-readable labels', () => {
		expect(roleLabel('editor')).toBe('Redakteur');
		expect(roleLabel('admin')).toBe('Admin');
		expect(roleLabel('pro')).toBe('Pro');
		expect(roleLabel(undefined)).toBe('Gast');
	});
});
