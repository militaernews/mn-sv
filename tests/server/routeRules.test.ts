import { describe, expect, test } from 'bun:test';
import {
	denialFor,
	meteredAppPath,
	requiredRight,
	routePath,
	ruleFor
} from '#lib/server/auth/routes.js';

describe('route table', () => {
	test('paths are decoded like the router does before rules are matched', () => {
		expect(routePath('/%67eo')).toBe('/geo');
		expect(requiredRight(routePath('/%61dmin/users')!)).toBe('admin');
		// Escaped slashes and percent signs stay escaped, as in SvelteKit's router.
		expect(routePath('/geo%2Fx')).toBe('/geo%2Fx');
		expect(routePath('/a%2567')).toBe('/a%2567');
		expect(routePath('/%E0')).toBeNull();
	});

	test('every app needs the apps right, including subpages and data requests', () => {
		for (const app of ['/geo', '/viz', '/chart', '/socmed', '/newsmix']) {
			expect(requiredRight(app)).toBe('apps');
			expect(requiredRight(`${app}/`)).toBe('apps');
			expect(requiredRight(`${app}/some/page`)).toBe('apps');
		}
		expect(requiredRight('/newsmix/api/favorites')).toBe('apps');
		expect(requiredRight('/newsmix/channel/42')).toBe('apps');
	});

	test('prefixes match whole segments only', () => {
		expect(requiredRight('/vizzy')).toBeNull();
		expect(requiredRight('/administrator')).toBeNull();
		expect(requiredRight('/geography')).toBeNull();
	});

	test('the longest prefix wins, so public exceptions carve out of a rule', () => {
		for (const path of [
			'/newsmix/api/avatar/abc',
			'/newsmix/compare',
			'/newsmix/stats',
			'/viz/api/collections',
			'/viz/api/thumbs/key'
		]) {
			expect(ruleFor(path), path).toBeNull();
		}
		expect(requiredRight('/viz/api/history/1')).toBe('history');
		// The search is the paid app itself.
		expect(requiredRight('/viz/api/search/text')).toBe('apps');
		expect(requiredRight('/viz/api/search/image')).toBe('apps');
	});

	test('the admin area needs the admin right; admin stats check themselves', () => {
		expect(requiredRight('/admin')).toBe('admin');
		expect(requiredRight('/admin/gifts')).toBe('admin');
		expect(requiredRight('/api/admin/telemetry')).toBe('admin');
		expect(requiredRight('/api/admin/editor-invites')).toBe('admin');
		expect(requiredRight('/api/admin/stats')).toBeNull();
	});

	test('only paid app pages count as metered app opens', () => {
		for (const path of [
			'/geo',
			'/geo/',
			'/viz',
			'/chart',
			'/socmed',
			'/socmed/twitter',
			'/newsmix',
			'/newsmix/channel/42'
		])
			expect(meteredAppPath(path), path).toBe(true);
		for (const path of [
			'/socmed/converters',
			'/newsmix/stats',
			'/newsmix/compare',
			'/newsmix/api/channels',
			'/viz/api/search/text',
			'/viz/api/history/1',
			'/api/geo/aircraft',
			'/api/osint2/capture',
			'/profile',
			'/litfass'
		])
			expect(meteredAppPath(path), path).toBe(false);
	});

	test('public pages have no rule', () => {
		for (const path of ['/', '/login', '/pricing', '/docs', '/brand', '/profile', '/api/me']) {
			expect(ruleFor(path), path).toBeNull();
		}
	});
});

describe('denials', () => {
	test('anonymous page visits go to login with a local next URL', () => {
		expect(denialFor('/viz', 'apps', false)).toEqual({
			kind: 'login',
			location: '/login?next=%2Fviz'
		});
		expect(denialFor('/admin', 'admin', false)).toMatchObject({ kind: 'login' });
		// Suggestion links carry their fields in the query; the login return keeps them.
		const suggestion = denialFor(
			'/newsmix/channel/new?channelId=1&channelName=Example',
			'apps',
			false
		);
		expect(suggestion.kind).toBe('login');
		if (suggestion.kind === 'login') {
			expect(new URL(suggestion.location, 'https://site.example').searchParams.get('next')).toBe(
				'/newsmix/channel/new?channelId=1&channelName=Example'
			);
		}
	});

	test('signed-in users without a plan go to pricing', () => {
		expect(denialFor('/chart', 'apps', true)).toEqual({
			kind: 'pricing',
			location: '/pricing?next=%2Fchart'
		});
	});

	test('signed-in users without another right get 403', () => {
		expect(denialFor('/admin', 'admin', true)).toMatchObject({ kind: 'status', status: 403 });
	});

	test('APIs answer 401 for anonymous and 403 for missing rights', () => {
		expect(denialFor('/api/admin/telemetry', 'admin', false)).toMatchObject({ status: 401 });
		expect(denialFor('/api/admin/telemetry', 'admin', true)).toMatchObject({ status: 403 });
		expect(denialFor('/newsmix/api/favorites', 'apps', true)).toMatchObject({ status: 403 });
	});
});
