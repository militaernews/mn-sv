import { describe, expect, test } from 'bun:test';
import { filterCountries, sortCountries, type CountryItem } from '#lib/intel/countries.js';

const item = (code: string, name: string, sources: number, score: number | null): CountryItem => ({
	code,
	name,
	sources,
	score
});

const ITEMS: CountryItem[] = [
	item('DE', 'Germany', 12, 60),
	item('TR', 'Türkiye', 5, 90),
	item('UA', 'Ukraine', 20, 30),
	item('US', 'United States', 0, null)
];

describe('country monitor', () => {
	test('filters on the name regardless of case, accents or order', () => {
		expect(filterCountries(ITEMS, 'tur').map((c) => c.code)).toEqual(['TR']);
		expect(filterCountries(ITEMS, 'TÜRKIYE').map((c) => c.code)).toEqual(['TR']);
		expect(filterCountries(ITEMS, 'uni states').map((c) => c.code)).toEqual(['US']);
	});

	test('the code works as a search term', () => {
		expect(filterCountries(ITEMS, 'ua').map((c) => c.code)).toEqual(['UA']);
	});

	test('an empty query keeps everything', () => {
		expect(filterCountries(ITEMS, '   ')).toHaveLength(ITEMS.length);
	});

	test('no match is an empty list, not an error', () => {
		expect(filterCountries(ITEMS, 'atlantis')).toEqual([]);
	});

	test('sorts by sources by default, then name', () => {
		expect(sortCountries(ITEMS, 'sources').map((c) => c.code)).toEqual(['UA', 'DE', 'TR', 'US']);
	});

	test('sorts alphabetically on request', () => {
		expect(sortCountries(ITEMS, 'az').map((c) => c.name)).toEqual([
			'Germany',
			'Türkiye',
			'Ukraine',
			'United States'
		]);
	});

	test('activity puts scored countries first, unscored last', () => {
		expect(sortCountries(ITEMS, 'activity').map((c) => c.code)).toEqual(['TR', 'DE', 'UA', 'US']);
	});

	test('sorting leaves the input alone', () => {
		const copy = [...ITEMS];
		sortCountries(ITEMS, 'az');
		expect(ITEMS).toEqual(copy);
	});
});
