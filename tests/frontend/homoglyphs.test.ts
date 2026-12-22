import { describe, expect, test } from 'bun:test';
import { allTwins, checkName, letters, likeness, scriptsIn, skeleton } from '#lib/homoglyphs.js';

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

	test('marks the letters that do not belong to the rest', () => {
		// A Cyrillic А in a Latin name, and a character nobody sees.
		const name = letters('Аlp\u200Bha');
		expect(name.map((letter) => letter.kind)).toEqual([
			'foreign',
			'plain',
			'plain',
			'invisible',
			'plain',
			'plain'
		]);
		expect(name[0]).toMatchObject({ code: 'U+0410', script: 'cyrillic', reads: 'a' });
		expect(name[1].reads).toBeUndefined();
		// The other way round it is the Latin letter that is out of place.
		expect(letters('Приvет')[3]).toMatchObject({ kind: 'foreign', script: 'latin' });
		expect(letters('Привет 24').every((letter) => letter.kind === 'plain')).toBe(true);
	});

	test('knows words that could be Latin letter by letter', () => {
		expect(allTwins('сосо')).toBe(true);
		expect(allTwins('Привет')).toBe(false);
		expect(allTwins('coco')).toBe(false);
	});

	test('says how easily two names are mixed up', () => {
		expect(likeness('Alpha', 'Alpha')).toBe('same');
		expect(likeness('Аlpha', 'Alpha')).toBe('twin');
		expect(likeness('Al\u200Bpha', 'Alpha')).toBe('twin');
		expect(likeness('alpha_news', 'AlphaNews')).toBe('twin');
		expect(likeness('AlphaNevs', 'AlphaNews')).toBe('close');
		expect(likeness('Bravo', 'Alpha')).toBe('different');
	});
});
