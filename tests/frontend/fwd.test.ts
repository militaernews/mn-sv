import { describe, expect, test } from 'bun:test';
import {
	defaultTitle,
	fillDays,
	filterLinks,
	fwdAuthors,
	normalizeTarget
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
