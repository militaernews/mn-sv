/** Finding a country by what somebody types. */
import { describe, expect, test } from 'bun:test';
import { findCountries } from '#lib/intel/countries.js';

const NAMES: Record<string, string> = {
	DE: 'Germany',
	GE: 'Georgia',
	NE: 'Niger',
	NG: 'Nigeria',
	GB: 'United Kingdom',
	US: 'United States',
	TR: 'Türkiye',
	UA: 'Україна'
};
const find = (query: string) => findCountries(Object.keys(NAMES), query, (code) => NAMES[code]);

describe('findCountries', () => {
	test('ignores case and accents', () => {
		expect(find('turkiye')).toEqual(['TR']);
		expect(find('УКРАЇНА')).toEqual(['UA']);
	});
	test('needs every word, in any order', () => {
		expect(find('kingdom united')).toEqual(['GB']);
		expect(find('united')).toEqual(['GB', 'US']);
		expect(find('united atlantis')).toEqual([]);
	});
	test('knows country codes, but names that start with the text come first', () => {
		expect(find('de')).toEqual(['DE']);
		expect(find('ge')).toEqual(['GE', 'DE', 'NE', 'NG']);
	});
	test('an empty query lists all by name', () => {
		expect(find(' ')).toHaveLength(8);
		expect(find('')[0]).toBe('GE');
	});
});
