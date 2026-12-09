import { describe, expect, test } from 'bun:test';
import { checkName, scriptsIn, skeleton } from '#lib/homoglyphs.js';

describe('name spoof check', () => {
	test('reads look-alike letters as Latin', () => {
		// Cyrillic А, р, then Latin.
		expect(skeleton('Аlрһa')).toBe('alpha');
		expect(skeleton('Ωmega')).toBe('wmega');
		expect(skeleton('MilitärNews')).toBe('militärnews');
	});

	test('drops invisible characters', () => {
		expect(skeleton('Mili\u200Btaer')).toBe('militaer');
		expect(checkName('Mili\u200Btaer').invisible).toEqual(['U+200B']);
	});

	test('names the scripts in use', () => {
		expect(scriptsIn('Alpha')).toEqual(['latin']);
		expect(scriptsIn('Аlpha')).toContain('cyrillic');
		expect(scriptsIn('Привет')).toEqual(['cyrillic']);
		expect(scriptsIn('αλφα')).toEqual(['greek']);
		expect(scriptsIn('東京')).toEqual(['other']);
		expect(scriptsIn('123 🚀')).toEqual([]);
	});

	test('flags names that mix scripts', () => {
		expect(checkName('Аlpha').mixed).toBe(true);
		expect(checkName('Alpha').mixed).toBe(false);
		expect(checkName('Привет').mixed).toBe(false);
		// Digits and emoji are not a script.
		expect(checkName('Alpha 42 🚀').mixed).toBe(false);
	});
});
