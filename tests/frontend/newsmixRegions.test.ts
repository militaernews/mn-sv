import { describe, expect, test } from 'bun:test';
import {
	canonicalBias,
	hasRegion,
	joinBias,
	parseBias,
	primaryRegion,
	regionCodeList,
	regionCodes,
	regionFlag,
	regionName,
	regionOptions
} from '#lib/newsmix/regions.js';

describe('bias parsing', () => {
	test('splits several flags into countries, primary first', () => {
		expect(parseBias('🇺🇦')).toEqual(['🇺🇦']);
		expect(parseBias('🇸🇩🇷🇺')).toEqual(['🇸🇩', '🇷🇺']);
		expect(parseBias(' 🇸🇩 🇷🇺 🇸🇩 ')).toEqual(['🇸🇩', '🇷🇺']);
		expect(primaryRegion('🇸🇩🇷🇺')).toBe('🇸🇩');
		expect(parseBias('')).toEqual([]);
		expect(parseBias(null)).toEqual([]);
	});

	test('reads flags pair by pair, never across two flags', () => {
		// Andorra + Spain hides the symbols of Germany in the middle.
		expect(parseBias('🇦🇩🇪🇸')).toEqual(['🇦🇩', '🇪🇸']);
		expect(hasRegion('🇦🇩🇪🇸', '🇩🇪')).toBe(false);
		expect(hasRegion('🇸🇩🇷🇺', '🇷🇺')).toBe(true);
	});

	test('keeps legacy free text whole', () => {
		expect(parseBias('pro-Kremlin')).toEqual(['pro-Kremlin']);
		expect(regionName('pro-Kremlin', 'en')).toBe('pro-Kremlin');
		expect(regionFlag('pro-Kremlin')).toBeNull();
	});

	test('accepts ISO codes as well as flags', () => {
		expect(parseBias('UA')).toEqual(['UA']);
		expect(parseBias('ua, ru')).toEqual(['UA', 'RU']);
		expect(parseBias('UA RU UA')).toEqual(['UA', 'RU']);
		expect(regionFlag('UA')).toBe('🇺🇦');
		expect(regionFlag('UA,RU')).toBe('🇺🇦🇷🇺');
		expect(regionFlag('🇺🇦')).toBe('🇺🇦');
		expect(regionName('UA', 'en')).toBe('Ukraine');
		expect(regionName('UA RU', 'en')).toBe('Ukraine / Russia');
	});

	test('joins countries back into the stored form', () => {
		expect(joinBias(['🇸🇩', '🇷🇺', '🇸🇩', ''])).toBe('🇸🇩🇷🇺');
		expect(joinBias(parseBias('🇸🇩🇷🇺'))).toBe('🇸🇩🇷🇺');
		expect(joinBias([])).toBe('');
	});

	test('names and flags cover every country', () => {
		expect(regionName('🇸🇩🇷🇺', 'en')).toBe('Sudan / Russia');
		expect(regionName('🇺🇦', 'en')).toBe('Ukraine');
		expect(regionFlag('🇸🇩🇷🇺')).toBe('🇸🇩🇷🇺');
	});

	test('options keep stored values that are not flags', () => {
		const options = regionOptions('en', '🇺🇦custom');
		expect(options.some((option) => option.value === '🇺🇦custom')).toBe(false);
		expect(regionOptions('en', 'custom').some((option) => option.value === 'custom')).toBe(true);
	});

	test('region codes read a stored bias like the data API', () => {
		expect(regionCodes('🇸🇩🇷🇺')).toEqual(['SD', 'RU']);
		expect(regionCodes('ua, ru')).toEqual(['UA', 'RU']);
		expect(regionCodes('🇺🇦')).toEqual(['UA']);
		expect(regionCodes('pro-Kremlin')).toEqual(['pro-Kremlin']);
		expect(regionCodes(null)).toEqual([]);
	});

	test('stores countries as canonical ISO codes and keeps legacy free text', () => {
		expect(canonicalBias('🇺🇦')).toBe('UA');
		expect(canonicalBias('🇸🇩🇷🇺')).toBe('SD RU');
		expect(canonicalBias('ua, ru')).toBe('UA RU');
		expect(canonicalBias('UA RU UA')).toBe('UA RU');
		expect(canonicalBias('pro-Kremlin')).toBe('pro-Kremlin');
		expect(canonicalBias('')).toBe('');
		expect(canonicalBias(null)).toBe('');
		expect(regionCodeList(['🇸🇩', 'ru', 'SD', 'pro-Kremlin'])).toEqual(['SD', 'RU', 'pro-Kremlin']);
	});
});
