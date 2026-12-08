import { describe, expect, test } from 'bun:test';
import { displayName, hasLatin, transliterate } from '#lib/newsmix/names.js';

describe('channel display names', () => {
	test('keeps names that are already Latin', () => {
		expect(displayName('Front Report', 'frontreport')).toBe('Front Report');
		expect(displayName('🇺🇦 Alpha', 'alpha')).toBe('🇺🇦 Alpha');
		expect(displayName(' TG: Новости ', null)).toBe('TG: Новости');
	});

	test('transliterates Cyrillic, keeping the case', () => {
		expect(transliterate('Дзержинск')).toBe('Dzerzhinsk');
		expect(transliterate('НОВОСТИ')).toBe('NOVOSTI');
		expect(transliterate('Новости Украины')).toBe('Novosti Ukrainy');
		expect(transliterate('Їжачок')).toBe('Yizhachok');
		expect(transliterate('Щенок')).toBe('Shchenok');
	});

	test('gives a non-Cyrillic name the handle instead', () => {
		expect(displayName('東京', 'tokyo')).toBe('@tokyo');
		expect(displayName('東京', null)).toBe('東京');
		expect(displayName('', 'empty')).toBe('@empty');
	});

	test('keeps digits and punctuation while transliterating', () => {
		expect(transliterate('Сводка № 42!')).toBe('Svodka № 42!');
		expect(displayName('Сводка 2024', null)).toBe('Svodka 2024');
	});

	test('knows Latin from other scripts', () => {
		expect(hasLatin('abc')).toBe(true);
		expect(hasLatin('Привет')).toBe(false);
		expect(hasLatin('123 🚀')).toBe(false);
	});

	test('covers the Ukrainian and Russian alphabets', () => {
		expect(transliterate('Ґанок')).toBe('Ganok');
		expect(transliterate('Єдність')).toBe('Yednist');
		expect(transliterate('Їжак')).toBe('Yizhak');
		expect(transliterate('Схід')).toBe('Skhid');
		expect(transliterate('Мысль')).toBe('Mysl');
		expect(transliterate('Съезд')).toBe('Sezd');
		expect(transliterate('Подъём')).toBe('Podyom');
	});

	test('leaves mixed-script names alone and tidies spacing', () => {
		expect(displayName('  TG:   Новости  ', 'tgnews')).toBe('TG: Новости');
		expect(displayName('Новини   України', null)).toBe('Novini Ukrayini');
		expect(displayName('🚀', 'rocket')).toBe('@rocket');
	});
});
