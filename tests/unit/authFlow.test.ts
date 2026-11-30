import { describe, expect, test } from 'bun:test';
import {
	externalRedirect,
	loginError,
	safeNext
} from '../../frontend/src/lib/server/auth/authFlow.js';

describe('safeNext', () => {
	test('keeps local paths including query strings', () => {
		expect(safeNext('/geo?x=1')).toBe('/geo?x=1');
		expect(safeNext('/newsmix/channel/7')).toBe('/newsmix/channel/7');
	});

	test('falls back to the home page for missing or unsafe values', () => {
		expect(safeNext(null)).toBe('/');
		expect(safeNext(undefined)).toBe('/');
		expect(safeNext('')).toBe('/');
		expect(safeNext('geo')).toBe('/');
		expect(safeNext('https://evil.example')).toBe('/');
		expect(safeNext('//evil.example')).toBe('/');
		expect(safeNext('/geo\nheader: value')).toBe('/');
		expect(safeNext('/geo\rheader: value')).toBe('/');
	});
});

describe('login errors', () => {
	test('redirect to login with a coded error and a short request id', () => {
		try {
			loginError('expired', '/chart');
			throw new Error('loginError did not redirect');
		} catch (error) {
			const redirect = error as { status?: number; location?: string };
			expect(redirect.status).toBe(302);
			expect(redirect.location).toContain('/login?error=expired');
			expect(redirect.location).toMatch(/rid=[a-z0-9]{8}$/);
		}
	});
});

describe('external redirects', () => {
	test('allow the Google OAuth origin', () => {
		try {
			externalRedirect('https://accounts.google.com/o/oauth2/v2/auth?x=1');
			throw new Error('externalRedirect did not redirect');
		} catch (error) {
			const redirect = error as { status?: number; location?: string };
			expect(redirect.status).toBe(302);
			expect(redirect.location).toContain('https://accounts.google.com');
		}
	});
});
