import { describe, expect, test } from 'bun:test';
import {
	clicksOf,
	defaultTitle,
	fillDays,
	filterLinks,
	fwdAuthors,
	linkTo,
	normalizeTarget,
	plainAddress
} from '../../frontend/src/lib/fwd/links.js';

describe('fwd helpers', () => {
	test('fwdAuthors adds the MCP pass author and never an empty one', () => {
		expect(fwdAuthors('a@b.org', 42)).toEqual(['a@b.org', 'mcp:42']);
		expect(fwdAuthors('', 42)).toEqual(['mcp:42']);
		expect(fwdAuthors('  ', null)).toEqual([]);
		expect(fwdAuthors('123', undefined)).toEqual(['123']);
	});

	test('normalizeTarget accepts http(s) and bare domains only', () => {
		expect(normalizeTarget('https://example.com/a')).toBe('https://example.com/a');
		expect(normalizeTarget('  example.com/a?b=1 ')).toBe('https://example.com/a?b=1');
		expect(normalizeTarget('http://t.me/x')).toBe('http://t.me/x');
		expect(normalizeTarget('javascript:alert(1)')).toBeNull();
		expect(normalizeTarget('ftp://example.com')).toBeNull();
		expect(normalizeTarget('not a url')).toBeNull();
		expect(normalizeTarget('word')).toBeNull();
		expect(normalizeTarget('')).toBeNull();
	});

	test('plainAddress leaves out what every address has', () => {
		expect(plainAddress('https://www.example.com/a?b=1')).toBe('example.com/a?b=1');
		expect(plainAddress('http://t.me/x/')).toBe('t.me/x');
	});

	test('linkTo finds the link that already leads somewhere', () => {
		const links = [{ target: 'https://www.example.com/a' }, { target: 'https://example.com/b' }];
		expect(linkTo(links, 'http://example.com/a/')).toBe(links[0]);
		expect(linkTo(links, 'https://example.com/A')).toBeUndefined();
	});

	test('clicksOf only says "none" when the list of the ten most clicked is not full', () => {
		const links = [{ id: 1 }, { id: 2 }];
		const top = (count: number) =>
			Array.from({ length: count }, (_, i) => ({ id: i + 2, clicks: 20 - i }));
		expect(clicksOf(links, top(1))).toEqual(
			new Map([
				[2, 20],
				[1, 0]
			])
		);
		expect(clicksOf(links, top(10)).has(1)).toBe(false);
	});

	test('defaultTitle uses host and first path segment', () => {
		expect(defaultTitle('https://www.example.com/news/item')).toBe('example.com/news');
		expect(defaultTitle('https://t.me')).toBe('t.me');
	});

	test('fillDays returns 14 consecutive days with zeros filled', () => {
		const days = fillDays([{ day: '2026-12-01', clicks: 4 }], 14, new Date('2026-12-01T12:00:00Z'));
		expect(days).toHaveLength(14);
		expect(days[0].day).toBe('2026-11-18');
		expect(days[13]).toEqual({ day: '2026-12-01', clicks: 4 });
		expect(days.slice(0, 13).every((row) => row.clicks === 0)).toBe(true);
	});

	test('filterLinks matches title, target and short link', () => {
		const links = [
			{ title: 'Report', target: 'https://a.com/x', short: 'https://s/1' },
			{ title: 'Map', target: 'https://b.org/y', short: 'https://s/2' }
		];
		expect(filterLinks(links, '')).toHaveLength(2);
		expect(filterLinks(links, 'b.org')).toEqual([links[1]]);
		expect(filterLinks(links, 'REPORT a.com')).toEqual([links[0]]);
	});
});
