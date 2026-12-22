/** Ranking of the quick search, and the marks inside its hits. */
import { describe, expect, test } from 'bun:test';
import { highlightWords } from '#lib/highlight.js';
import { matchScore, rank, tokens } from '#lib/paletteSearch.js';

const titles = (query: string, entries: { title: string; text?: string; keywords?: string }[]) =>
	rank(entries, query).map((entry) => entry.title);

describe('quick search ranking', () => {
	test('a query is split into folded words', () => {
		expect(tokens('  Länder  Karte ')).toEqual(['lander', 'karte']);
		expect(tokens('   ')).toEqual([]);
	});

	test('the exact title beats a longer one, and the title beats the description', () => {
		expect(
			titles('geo', [
				{ title: 'Charts', text: 'Also for geo data' },
				{ title: 'Geography guide' },
				{ title: 'Geo' }
			])
		).toEqual(['Geo', 'Geography guide', 'Charts']);
	});

	test('every word of the query has to fit somewhere', () => {
		const entries = [
			{ title: 'Newsmix network', keywords: 'graph' },
			{ title: 'Newsmix numbers', keywords: 'stats' }
		];
		expect(titles('newsmix graph', entries)).toEqual(['Newsmix network']);
		expect(titles('newsmix recipe', entries)).toEqual([]);
	});

	test('accents do not matter, and synonyms are found', () => {
		const entries = [{ title: 'Über uns', keywords: 'about team' }, { title: 'Preise' }];
		expect(titles('uber', entries)).toEqual(['Über uns']);
		expect(titles('about', entries)).toEqual(['Über uns']);
	});

	test('missing letters still find a longer word, short queries stay strict', () => {
		const entries = [{ title: 'Newsmix' }];
		expect(titles('nwsmix', entries)).toEqual(['Newsmix']);
		expect(titles('nwx', entries)).toEqual([]);
	});

	test('an empty query matches nothing, equal hits keep their order', () => {
		expect(matchScore('', { title: 'Geo' })).toBe(0);
		expect(titles('map', [{ title: 'Map A' }, { title: 'Map B' }])).toEqual(['Map A', 'Map B']);
	});
});

describe('highlightWords', () => {
	const marked = (value: string, query: string) =>
		highlightWords(value, query)
			.map((part) => (part.hit ? `[${part.text}]` : part.text))
			.join('');

	test('marks every word of the query on its own', () => {
		expect(marked('Front Report from the front', 'front rep')).toBe(
			'[Front] [Rep]ort from the [front]'
		);
	});

	test('ignores accents and keeps the original letters', () => {
		expect(marked('Länder-Monitor', 'lander')).toBe('[Länder]-Monitor');
	});

	test('leaves the text alone without a query or a match', () => {
		expect(marked('Geo', '')).toBe('Geo');
		expect(marked('Geo', 'xyz')).toBe('Geo');
	});
});
