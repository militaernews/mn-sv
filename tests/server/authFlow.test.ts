import { describe, expect, test } from 'bun:test';
import { externalRedirect, loginError, safeNext } from '#lib/server/auth/authFlow.js';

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

	test('refuses paths that browsers read as another host', () => {
		// Browsers treat `\` as `/` and drop tabs, so these all mean `//evil.example`.
		for (const value of [
			'/\\evil.example',
			'/\\/evil.example',
			'/\t/evil.example',
			'/\n/evil.example',
			'\\\\evil.example',
			'/%09/evil.example/..'
		]) {
			expect(new URL(safeNext(value), 'https://site.example').host).toBe('site.example');
		}
		expect(safeNext('/\\evil.example')).toBe('/');
		expect(safeNext('/\t/evil.example')).toBe('/');
	});

	test('keeps the hash of a local path', () => {
		expect(safeNext('/docs/x#install')).toBe('/docs/x#install');
	});
});

describe('login errors', () => {
	test('redirect to login with a coded error, return path and a short request id', () => {
		try {
			loginError('expired', '/chart?x=1');
			throw new Error('loginError did not redirect');
		} catch (error) {
			const redirect = error as { status?: number; location?: string };
			expect(redirect.status).toBe(302);
			const location = new URL(redirect.location!, 'https://site.example');
			expect(location.pathname).toBe('/login');
			expect(location.searchParams.get('error')).toBe('expired');
			expect(location.searchParams.get('next')).toBe('/chart?x=1');
			expect(location.searchParams.get('rid')).toMatch(/^[a-z0-9]{8}$/);
		}
	});

	test('does not forward an unsafe return path', () => {
		try {
			loginError('state', 'https://evil.example');
			throw new Error('loginError did not redirect');
		} catch (error) {
			const location = new URL((error as { location: string }).location, 'https://site.example');
			expect(location.searchParams.has('next')).toBe(false);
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
