/** "Jump back in" and the "something new" dot: what is kept, and what never is. */
import { describe, expect, test } from 'bun:test';
import { isFresh, plainTitle, remember, worthRemembering } from '#lib/visits.js';

describe('trail', () => {
	test('keeps content pages', () => {
		for (const path of ['/newsmix/channel/42', '/intel/ukraine', '/docs/viz', '/chart'])
			expect(worthRemembering(path)).toBe(true);
	});

	test('never keeps sections, accounts, the console or one-time links', () => {
		for (const path of [
			'/',
			'/tools',
			'/profile',
			'/login',
			'/admin',
			'/admin/users/7',
			'/invite/abc',
			'/gift/abc',
			'/newsmix/channel/42/edit',
			'/newsmix/channel/new',
			'/newsmix/pending',
			'/litfass/ad/9'
		])
			expect(worthRemembering(path)).toBe(false);
	});

	test('puts the newest first, once, and forgets the oldest', () => {
		const entry = (n: number) => ({ href: `/docs/${n}`, title: String(n) });
		let list = [1, 2, 3, 4, 5, 6, 7, 8, 9].reduce(
			(all, n) => remember(all, entry(n)),
			[] as { href: string; title: string }[]
		);
		expect(list.map((item) => item.title)).toEqual(['9', '8', '7', '6', '5', '4', '3', '2']);
		list = remember(list, { href: '/docs/5', title: 'Five' });
		expect(list.map((item) => item.title)).toEqual(['Five', '9', '8', '7', '6', '4', '3', '2']);
	});

	test('drops the site name from page titles', () => {
		expect(plainTitle('Front Report · MilitärNews')).toBe('Front Report');
		expect(plainTitle('Viz | MilitärNews')).toBe('Viz');
		expect(plainTitle('MilitärNews tools')).toBe('MilitärNews tools');
	});
});

describe('something new', () => {
	test('only after a visit, and only for a later day', () => {
		expect(isFresh('2026-12-21', null)).toBe(false);
		expect(isFresh('2026-12-21', '2026-12-21')).toBe(false);
		expect(isFresh('2026-12-21', '2026-12-20')).toBe(true);
		expect(isFresh(undefined, '2026-12-20')).toBe(false);
	});
});
