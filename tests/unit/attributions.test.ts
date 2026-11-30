import { describe, expect, test } from 'bun:test';
import { ATTRIBUTIONS, ATTRIBUTION_GROUPS } from '../../frontend/src/lib/attributions.js';

const groups = ATTRIBUTION_GROUPS.map((group) => group.key);

describe('licence inventory', () => {
	test('every entry belongs to a declared group', () => {
		for (const item of ATTRIBUTIONS) {
			expect(groups, item.name).toContain(item.group);
		}
	});

	test('names are unique and links are absolute HTTPS URLs', () => {
		const names = ATTRIBUTIONS.map((item) => item.name);
		expect(new Set(names).size).toBe(names.length);
		for (const item of ATTRIBUTIONS) {
			expect(item.url, item.name).toMatch(/^https:\/\//);
		}
	});

	test('every entry states a licence', () => {
		for (const item of ATTRIBUTIONS) {
			expect(item.license.trim(), item.name).not.toBe('');
		}
	});

	test('the main shipped stacks are covered', () => {
		const names = ATTRIBUTIONS.map((item) => item.name);
		for (const name of [
			'Svelte',
			'SvelteKit',
			'MapLibre GL JS',
			'python-telegram-bot',
			'Drizzle ORM',
			'OpenStreetMap contributors'
		]) {
			expect(names, name).toContain(name);
		}
	});

	test('groups are non-empty', () => {
		for (const group of ATTRIBUTION_GROUPS) {
			expect(
				ATTRIBUTIONS.some((item) => item.group === group.key),
				group.key
			).toBe(true);
		}
	});
});
