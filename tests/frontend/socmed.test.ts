import { describe, expect, test } from 'bun:test';
import { TOOLKIT } from '../../frontend/src/lib/socmed/toolkit.js';
import {
	QUICK_PLATFORMS,
	buildToolUrl,
	pagePath,
	quickSearchUrl,
	searchToolkit,
	toolKind
} from '../../frontend/src/lib/socmed/search.js';

describe('socmed toolkit', () => {
	test('every search tool has a placeholder for each field', () => {
		for (const page of TOOLKIT) {
			for (const section of page.sections) {
				for (const tool of section.tools) {
					if (toolKind(tool) !== 'search') continue;
					for (const field of tool.fields ?? []) {
						expect(tool.url).toContain(`{${field.name}}`);
					}
				}
			}
		}
	});

	test('section titles have no trailing colon', () => {
		for (const page of TOOLKIT) {
			for (const section of page.sections) expect(section.title.endsWith(':')).toBe(false);
		}
	});

	test('buildToolUrl encodes and trims values', () => {
		const tool = {
			label: 'x',
			url: 'https://example.com/?q={a}&r={b}',
			fields: [
				{ name: 'a', placeholder: 'A' },
				{ name: 'b', placeholder: 'B' }
			]
		};
		expect(buildToolUrl(tool, { a: ' Jane Doe ', b: 'a&b' })).toBe(
			'https://example.com/?q=Jane%20Doe&r=a%26b'
		);
	});

	test('searchToolkit finds tools across pages and ranks label matches first', () => {
		const hits = searchToolkit(TOOLKIT, 'location');
		expect(hits.length).toBeGreaterThan(0);
		expect(hits[0].tool.label.toLowerCase()).toContain('location');
		expect(searchToolkit(TOOLKIT, '   ')).toEqual([]);
		expect(searchToolkit(TOOLKIT, 'zzzz-no-such-tool')).toEqual([]);
	});

	test('searchToolkit matches every word, also on page names', () => {
		const hits = searchToolkit(TOOLKIT, 'twitter keywords');
		expect(hits.some((hit) => hit.tool.label === 'Posts based on keywords')).toBe(true);
		for (const hit of hits) expect(hit.page.title.toLowerCase()).toContain('twitter');
	});

	test('quick search scopes Google to the chosen platform', () => {
		expect(quickSearchUrl('', 'x')).toBe('');
		const url = new URL(quickSearchUrl('Jane Doe', 'telegram'));
		expect(url.hostname).toBe('www.google.com');
		expect(url.searchParams.get('q')).toBe('Jane Doe site:t.me');
		expect(new URL(quickSearchUrl('x', 'web')).searchParams.get('q')).toBe('x');
		expect(new Set(QUICK_PLATFORMS.map((item) => item.id)).size).toBe(QUICK_PLATFORMS.length);
	});

	test('page paths encode ids', () => {
		expect(pagePath({ id: 'G+Link' })).toBe('/socmed/G%2BLink');
	});
});
