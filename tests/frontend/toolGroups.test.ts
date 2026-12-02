/** Grouping of projects for the tools page and the home page. */
import { describe, expect, test } from 'bun:test';
import { PROJECTS } from '#lib/projects.js';
import { featuredFirst, toolGroupOf, toolGroups } from '#lib/toolGroups.js';

describe('toolGroups', () => {
	test('every project lands in exactly one group, in a fixed order', () => {
		const groups = toolGroups(PROJECTS);
		expect(groups.map((group) => group.id)).toEqual(['site', 'bots', 'games', 'more']);
		const ids = groups.flatMap((group) => group.projects.map((project) => project.id));
		expect(ids.sort()).toEqual(PROJECTS.map((project) => project.id).sort());
	});

	test('on-site tools, bots, games and external tools are told apart', () => {
		const byId = (id: string) => PROJECTS.find((project) => project.id === id)!;
		expect(toolGroupOf(byId('newsmix'))).toBe('site');
		expect(toolGroupOf(byId('litfass'))).toBe('site');
		const external = PROJECTS.find((p) => p.kind === 'tool' && !p.href.startsWith('/'));
		if (external) expect(toolGroupOf(external)).toBe('more');
		for (const bot of PROJECTS.filter((p) => p.kind === 'bot'))
			expect(toolGroupOf(bot)).toBe('bots');
	});

	test('featuredFirst keeps the featured order and skips unknown ids', () => {
		const { featured, rest } = featuredFirst(PROJECTS, ['viz', 'missing', 'newsmix']);
		expect(featured.map((project) => project.id)).toEqual(['viz', 'newsmix']);
		expect(rest).toHaveLength(PROJECTS.length - 2);
		expect(rest.some((project) => project.id === 'viz')).toBe(false);
	});
});
