import { describe, expect, test } from 'bun:test';
import {
	activeFilters,
	facets,
	filterNodes,
	languagesOf,
	matches,
	NO_FILTERS,
	type NetworkFilters
} from '../../frontend/src/lib/newsmix/networkFilter.js';
import type { NetworkNode } from '../../frontend/src/lib/newsmix/types.js';

const node = (over: Partial<NetworkNode> = {}): NetworkNode => ({
	id: 1,
	name: 'Front Report',
	username: 'frontreport',
	region: 'UA',
	regions: ['UA'],
	language: 'English',
	category: 'news',
	official: false,
	avatar: null,
	inFeeds: true,
	tracked: true,
	posts: 10,
	cited: 5,
	citing: 3,
	citedBy: 2,
	influence: 50,
	reliability: 4,
	corroborated: null,
	original: null,
	subscribers: 12_000,
	community: 0,
	x: 0,
	y: 0,
	...over
});

const filters = (over: Partial<NetworkFilters> = {}): NetworkFilters => ({
	...NO_FILTERS,
	...over
});

describe('network filters', () => {
	test('nothing set matches every channel', () => {
		expect(matches(node(), NO_FILTERS)).toBe(true);
		expect(activeFilters(NO_FILTERS)).toBe(0);
	});

	test('text matches name and handle, ignoring case and accents', () => {
		const uk = node({ name: 'Київська Хроніка', username: 'Kyiv_Chronicle' });
		expect(matches(uk, filters({ text: 'kyiv' }))).toBe(true);
		expect(matches(uk, filters({ text: 'ХРОНІКА' }))).toBe(true);
		expect(matches(uk, filters({ text: 'kyiv chronicle' }))).toBe(true);
		expect(matches(uk, filters({ text: 'kyiv moscow' }))).toBe(false);
	});

	test('a region matches any of a channel countries, flags and codes alike', () => {
		const both = node({ region: 'SD', regions: ['SD', '🇷🇺'] });
		expect(matches(both, filters({ regions: ['RU'] }))).toBe(true);
		expect(matches(both, filters({ regions: ['🇷🇺'] }))).toBe(true);
		expect(matches(both, filters({ regions: ['UA', 'SD'] }))).toBe(true);
		expect(matches(both, filters({ regions: ['UA'] }))).toBe(false);
	});

	test('languages split a combined value and match any of the picked', () => {
		const bilingual = node({ language: 'German/English' });
		expect(languagesOf(bilingual)).toEqual(['German', 'English']);
		expect(matches(bilingual, filters({ languages: ['English'] }))).toBe(true);
		expect(matches(bilingual, filters({ languages: ['Russian'] }))).toBe(false);
		expect(languagesOf(node({ language: null }))).toEqual([]);
	});

	test('category, official and feed membership', () => {
		const official = node({ official: true, inFeeds: false });
		expect(matches(official, filters({ official: true }))).toBe(true);
		expect(matches(official, filters({ official: true, inFeeds: true }))).toBe(false);
		expect(matches(official, filters({ categories: ['news'] }))).toBe(true);
		expect(matches(official, filters({ categories: ['opinion'] }))).toBe(false);
	});

	test('reliability and subscribers are floors, unrated channels drop out', () => {
		const rated = node({ reliability: 3, subscribers: 50_000 });
		expect(matches(rated, filters({ minReliability: 3 }))).toBe(true);
		expect(matches(rated, filters({ minReliability: 4 }))).toBe(false);
		expect(matches(node({ reliability: null }), filters({ minReliability: 1 }))).toBe(false);
		expect(matches(rated, filters({ minSubscribers: 100_000 }))).toBe(false);
		expect(matches(rated, filters({ minSubscribers: 10_000 }))).toBe(true);
		expect(matches(node({ subscribers: null }), filters({ minSubscribers: 1 }))).toBe(false);
	});

	test('filterNodes keeps the order and activeFilters counts every group', () => {
		const nodes = [
			node({ id: 1 }),
			node({ id: 2, regions: ['RU'], official: true }),
			node({ id: 3 })
		];
		expect(filterNodes(nodes, filters({ regions: ['RU'] })).map((n) => n.id)).toEqual([2]);
		expect(filterNodes(nodes, NO_FILTERS).map((n) => n.id)).toEqual([1, 2, 3]);
		expect(
			activeFilters(
				filters({ text: 'x', regions: ['RU', 'UA'], official: true, minReliability: 2 })
			)
		).toBe(5);
	});

	test('facets count channels per canonical country, most common first', () => {
		const nodes = [
			node({ id: 1, regions: ['🇺🇦', 'RU'], language: 'German/English' }),
			node({ id: 2, regions: ['UA'], language: 'English', category: null }),
			node({ id: 3, regions: ['🇷🇺'], language: 'German' })
		];
		const got = facets(nodes);
		expect(got.regions).toEqual([
			{ value: 'RU', count: 2 },
			{ value: 'UA', count: 2 }
		]);
		expect(got.languages).toEqual([
			{ value: 'English', count: 2 },
			{ value: 'German', count: 2 }
		]);
		expect(got.categories).toEqual([{ value: 'news', count: 2 }]);
	});
});
