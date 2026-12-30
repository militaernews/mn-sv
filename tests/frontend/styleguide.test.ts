/** The colour table in the styleguide must match the CSS tokens the site is drawn with. */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const guide = readFileSync('docs/agents/STYLEGUIDE.md', 'utf8');
const css = readFileSync('frontend/src/app.css', 'utf8');
const rows = [
	...guide.matchAll(
		/^\|\s*([^|]+?)\s*\|\s*`(--[a-z0-9-]+)`\s*\|\s*`(#[0-9a-f]{6})`\s*\|\s*`(#[0-9a-f]{6})`\s*\|$/gm
	)
];

describe('styleguide colours', () => {
	test('every row names the real tokens and values', () => {
		expect(rows.length).toBeGreaterThanOrEqual(12);
		for (const [, name, token, dark, light] of rows) {
			if (token.startsWith('--color-')) {
				expect(css, `${name} ${token}`).toContain(`${token}: ${dark};`);
				expect(light).toBe(dark);
				continue;
			}
			const values = [...css.matchAll(new RegExp(`^\\s*${token}: (#[0-9a-f]{6});`, 'gm'))].map(
				([, value]) => value
			);
			expect({ name, found: [...new Set(values)].toSorted() }).toEqual({
				name,
				found: [dark, light].toSorted()
			});
		}
	});

	test('the old guessed values are gone', () => {
		for (const stale of ['#eef6fc', '#dcecf8', '#0a7fbf', '#4ade80', '#ff7a6b']) {
			expect(guide).not.toContain(stale);
		}
	});
});
