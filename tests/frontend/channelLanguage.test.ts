import { describe, expect, test } from 'bun:test';
import { channelLanguage, languageLabel } from '#lib/newsmix/languages.js';

describe('channel language', () => {
	test('uses the stored value when present', () => {
		expect(channelLanguage('militaernews', 'Ukrainian')).toBe('Ukrainian');
	});

	test('falls back to known channels', () => {
		expect(channelLanguage('militaernews')).toBe('German');
		expect(channelLanguage('@blog_itisinteresting')).toBe('German/English');
		expect(channelLanguage('unknown')).toBeNull();
	});
});

describe('language label', () => {
	test('names a stored language in the language of the reader', () => {
		expect(languageLabel('Ukrainian', 'de')).toBe('Ukrainisch');
		expect(languageLabel('German', 'en')).toBe('German');
		expect(languageLabel('German/English', 'de')).toBe('Deutsch/Englisch');
	});

	test('reads codes as well', () => {
		expect(languageLabel('uk', 'en')).toBe('Ukrainian');
		expect(languageLabel('de/en', 'de')).toBe('Deutsch/Englisch');
	});

	test('starts a label with a capital letter, but not a word inside a sentence', () => {
		expect(languageLabel('Ukrainian', 'uk')).toBe('Українська');
		expect(languageLabel('Ukrainian', 'uk', true)).toBe('українська');
	});

	test('keeps what it cannot name', () => {
		expect(languageLabel('Surzhyk', 'de')).toBe('Surzhyk');
	});
});
