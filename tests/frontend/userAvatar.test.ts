import { describe, expect, test } from 'bun:test';
import { initials } from '#lib/userAvatar.js';

describe('avatar initials', () => {
	test('uses the first letters of the name', () => {
		expect(initials('Pentex Nyx')).toBe('PN');
		expect(initials('ada maria lovelace')).toBe('AM');
		expect(initials(' testername ')).toBe('TE');
	});
	test('handles punctuation, accents and empty names', () => {
		expect(initials('ana_news')).toBe('AN');
		expect(initials('Іван Петренко')).toBe('ІП');
		expect(initials('')).toBe('?');
	});
});
