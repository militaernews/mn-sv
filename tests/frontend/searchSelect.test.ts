import { describe, expect, test } from 'bun:test';
import {
	filterOptions,
	groupOptions,
	matches,
	moveActive,
	normalize,
	selectedOptions,
	toggleValue,
	type SelectOption
} from '#lib/searchSelect.js';
import { codeToFlag, regionOptions, REGION_CHOICES } from '#lib/newsmix/regions.js';

const options: SelectOption[] = [
	{ value: 'at', label: 'Österreich', group: 'europe', keywords: 'Austria AT' },
	{ value: 'ch', label: 'Schweiz', group: 'europe', hint: 'Zürich, Genève' },
	{ value: 'us', label: 'Vereinigte Staaten', group: 'america', keywords: 'USA' },
	{ value: 'ca', label: 'Kanada', group: 'america', disabled: true },
	{ value: 'de', label: 'Deutschland', group: 'europe' }
];

describe('normalize', () => {
	test('drops case and diacritics', () => {
		expect(normalize('  Österreich ')).toBe('osterreich');
		expect(normalize('Genève')).toBe('geneve');
		expect(normalize('Straße')).toBe('strasse');
	});
});

describe('matching', () => {
	test('ignores accents and case and searches hints and keywords', () => {
		expect(matches(options[0], 'OSTER')).toBe(true);
		expect(matches(options[0], 'austria')).toBe(true);
		expect(matches(options[1], 'zurich')).toBe(true);
		expect(matches(options[1], 'geneve')).toBe(true);
		expect(matches(options[2], 'usa')).toBe(true);
	});

	test('every word has to match', () => {
		expect(matches(options[2], 'vereinigte staaten')).toBe(true);
		expect(matches(options[2], 'vereinigte kanada')).toBe(false);
	});

	test('an empty query keeps every option in order', () => {
		expect(filterOptions(options, '  ')).toEqual(options);
	});

	test('labels starting with the query come first', () => {
		const found = filterOptions(options, 'sch').map((option) => option.value);
		expect(found).toEqual(['ch', 'de']);
		expect(filterOptions(options, 'xyz')).toEqual([]);
	});
});

describe('grouping', () => {
	test('keeps groups in first-seen order and options in order', () => {
		const groups = groupOptions(options);
		expect(groups.map((group) => group.group)).toEqual(['europe', 'america']);
		expect(groups[0].options.map((option) => option.value)).toEqual(['at', 'ch', 'de']);
	});

	test('options without a group form one unnamed group', () => {
		const groups = groupOptions([
			{ value: 'a', label: 'A' },
			{ value: 'b', label: 'B' }
		]);
		expect(groups).toHaveLength(1);
		expect(groups[0].group).toBeUndefined();
	});
});

describe('selection', () => {
	test('toggles values and keeps the pick order', () => {
		expect(toggleValue([], 'a')).toEqual(['a']);
		expect(toggleValue(['a', 'b'], 'c')).toEqual(['a', 'b', 'c']);
		expect(toggleValue(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
	});

	test('maps values to options and keeps unknown values', () => {
		const picked = selectedOptions(options, ['de', 'zz']);
		expect(picked[0].label).toBe('Deutschland');
		expect(picked[1]).toEqual({ value: 'zz', label: 'zz' });
	});
});

describe('keyboard movement', () => {
	const list: SelectOption[] = [
		{ value: 'a', label: 'A', disabled: true },
		{ value: 'b', label: 'B' },
		{ value: 'c', label: 'C', disabled: true },
		{ value: 'd', label: 'D' }
	];

	test('next and previous skip disabled options and wrap', () => {
		expect(moveActive(list, -1, 'next')).toBe(1);
		expect(moveActive(list, 1, 'next')).toBe(3);
		expect(moveActive(list, 3, 'next')).toBe(1);
		expect(moveActive(list, 1, 'previous')).toBe(3);
		expect(moveActive(list, -1, 'previous')).toBe(3);
	});

	test('first and last land on enabled options', () => {
		expect(moveActive(list, 2, 'first')).toBe(1);
		expect(moveActive(list, 0, 'last')).toBe(3);
	});

	test('nothing is active without enabled options', () => {
		expect(moveActive([], -1, 'next')).toBe(-1);
		expect(moveActive([{ value: 'x', label: 'X', disabled: true }], -1, 'first')).toBe(-1);
	});
});

describe('region options', () => {
	test('suggested regions come first, then every country by name', () => {
		const regions = regionOptions('en');
		expect(regions.slice(0, REGION_CHOICES.length).map((region) => region.value)).toEqual([
			...REGION_CHOICES
		]);
		expect(regions.length).toBeGreaterThan(240);
		expect(new Set(regions.map((region) => region.value)).size).toBe(regions.length);
		const rest = regions.filter((region) => region.group === 'all').map((region) => region.label);
		expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b, 'en')));
	});

	test('finds countries by English name or code in any language', () => {
		const regions = regionOptions('de');
		const austria = regions.find((region) => region.value === codeToFlag('AT'));
		expect(austria?.label).toBe('Österreich');
		expect(filterOptions(regions, 'austria').map((region) => region.value)).toContain('🇦🇹');
		expect(filterOptions(regions, 'osterr')[0].value).toBe('🇦🇹');
	});

	test('keeps a stored value that is not a flag', () => {
		const regions = regionOptions('en', 'Global');
		expect(regions.find((region) => region.value === 'Global')?.group).toBe('suggested');
	});
});
