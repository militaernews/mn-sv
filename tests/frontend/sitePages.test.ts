/** The one list of pages behind the rail, the phone menu, the quick search and the 404 page. */
import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, test } from 'bun:test';
import { isUnder, SITE_PAGES } from '#lib/sitePages.js';
import { closestPages, distance } from '#lib/suggest.js';

const ROUTES = join(import.meta.dir, '../../frontend/src/routes');

/** The folders below one, looking through route groups such as "(admin)". */
function below(folder: string): string[] {
	return readdirSync(folder, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => join(folder, entry.name))
		.flatMap((path) => (basename(path).startsWith('(') ? below(path) : [path]));
}

/** True when a route file answers the address, with parameters allowed on the way. */
function hasRoute(href: string): boolean {
	let folders = [ROUTES];
	for (const part of href.split('/').filter(Boolean)) {
		folders = folders
			.flatMap(below)
			.filter((path) => basename(path) === part || basename(path).startsWith('['));
	}
	return folders.some((folder) => existsSync(join(folder, '+page.svelte')));
}

describe('site pages', () => {
	test('every entry leads to a page that exists', () => {
		expect(SITE_PAGES.filter((page) => !hasRoute(page.href)).map((page) => page.href)).toEqual([]);
	});

	test('addresses and jump letters are unique', () => {
		const hrefs = SITE_PAGES.map((page) => page.href);
		expect(new Set(hrefs).size).toBe(hrefs.length);
		const keys = SITE_PAGES.map((page) => page.key).filter(Boolean);
		expect(new Set(keys).size).toBe(keys.length);
		// G starts a jump, so it cannot be the letter of a page.
		expect(keys).not.toContain('g');
	});

	test('a page is active for its own address and everything below it', () => {
		expect(isUnder('/docs/viz', '/docs')).toBe(true);
		expect(isUnder('/docs', '/docs')).toBe(true);
		expect(isUnder('/docs-old', '/docs')).toBe(false);
		expect(isUnder('/docs', '/')).toBe(false);
		expect(isUnder('/', '/')).toBe(true);
	});
});

describe('suggestions for an address that does not exist', () => {
	const pages = SITE_PAGES.filter((page) => !page.need);
	const closest = (path: string) => closestPages(path, pages).map((page) => page.href);

	test('counts the changed letters', () => {
		expect(distance('newsmix', 'newsmix')).toBe(0);
		expect(distance('newsmix', 'newmix')).toBe(1);
		expect(distance('', 'abc')).toBe(3);
	});

	test('finds a page behind a typo', () => {
		expect(closest('/newsmxi')[0]).toBe('/newsmix');
		expect(closest('/chnagelog')[0]).toBe('/changelog');
		expect(closest('/setings')[0]).toBe('/settings');
	});

	test('every word of the address counts', () => {
		expect(closest('/newsmxi/netwrok')[0]).toBe('/newsmix/network');
		expect(closest('/newsmix/statz')[0]).toBe('/newsmix/stats');
	});

	test('knows other names and languages', () => {
		expect(closest('/preise')).toContain('/pricing');
		expect(closest('/datenschutz')).toContain('/legal/privacy');
	});

	test('suggests nothing when nothing is close, and survives broken escapes', () => {
		expect(closest('/qqqqqqqq')).toEqual([]);
		expect(closest('/')).toEqual([]);
		expect(() => closest('/%E0%A4%A')).not.toThrow();
	});
});
