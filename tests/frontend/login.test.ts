import { beforeEach, describe, expect, test } from 'bun:test';
import { destination, keepWay, lastWay } from '#lib/login/memory.js';
import { problemOf } from '#lib/login/problems.js';
import { targetOf } from '#lib/login/target.js';

function storage() {
	const kept = new Map<string, string>();
	return {
		getItem: (key: string) => kept.get(key) ?? null,
		setItem: (key: string, value: string) => void kept.set(key, value),
		removeItem: (key: string) => void kept.delete(key)
	};
}

beforeEach(() => {
	for (const name of ['localStorage', 'sessionStorage']) {
		// Another test file may have left a stub that cannot be assigned to.
		Object.defineProperty(globalThis, name, {
			value: storage(),
			configurable: true,
			writable: true
		});
	}
});

describe('the page behind the sign-in', () => {
	const name = (next: string) => targetOf(next, 'en')?.name;

	test('is called like the tool, also below it and with a query', () => {
		expect(name('/geo')).toBe('Geo');
		expect(name('/newsmix/channel/@example?tab=posts#top')).toBe('Newsmix');
		expect(targetOf('/viz', 'en')).toMatchObject({ image: '/img/viz.svg', needsPass: true });
	});

	test('prefers the more exact page', () => {
		expect(targetOf('/socmed/converters', 'en')).toMatchObject({ needsPass: false });
		expect(name('/socmed/converters')).not.toBe(name('/socmed'));
		expect(name('/newsmix/favorites/')).not.toBe('Newsmix');
		expect(targetOf('/newsmix/favorites/', 'en')?.needsPass).toBe(true);
	});

	test('knows the pages of the account, gift links and invites', () => {
		expect(name('/profile')).toBe('Profile');
		expect(name('/settings')).toBe('Settings');
		expect(name('/gift/abcd1234')).toBe('Gift code');
		expect(name('/invite/abcd1234')).toBe('Editor invite');
	});

	test('stays silent about the start page and what it does not know', () => {
		for (const next of ['/', '/?ref=1', '/nowhere', '/geography'])
			expect(targetOf(next, 'en')).toBeNull();
	});
});

describe('a sign-in that failed', () => {
	test('is explained by its code', () => {
		expect(problemOf(null)).toBeNull();
		expect(problemOf('state')?.title()).not.toBe(problemOf('telegram')?.title());
		expect(problemOf('google-config')).toBe(problemOf('google'));
		expect(problemOf('constructor')?.title()).toBe(problemOf('anything')?.title());
	});

	test('still leads to the page somebody wanted', () => {
		const at = (query: string) => destination(new URLSearchParams(query));
		expect(at('next=%2Fgeo')).toBe('/geo');
		expect(at('error=google&rid=ab12cd34')).toBe('/geo');
		expect(at('error=google&next=%2Fviz')).toBe('/viz');
		// A new visit without a page starts afresh.
		expect(at('')).toBe('/');
		expect(at('error=google')).toBe('/');
	});

	test('never leads off the site', () => {
		sessionStorage.setItem('mn:login-next:v1', 'https://evil.example');
		expect(destination(new URLSearchParams('error=google'))).toBe('/');
	});
});

test('the last way is a known one or nothing', () => {
	expect(lastWay()).toBeNull();
	keepWay('google');
	expect(lastWay()).toBe('google');
	keepWay(null);
	expect(lastWay()).toBeNull();
	localStorage.setItem('mn:login:v1', 'myspace');
	expect(lastWay()).toBeNull();
});
