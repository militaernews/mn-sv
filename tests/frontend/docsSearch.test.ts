/** Search inside the guides: which sections match and what is shown of them. */
import { describe, expect, test } from 'bun:test';
import { searchParts, snippet, type DocPart } from '#lib/docsSearch.js';
import { readingMinutes } from '#lib/docsMeta.js';

const PARTS: DocPart[] = [
	{ slug: 'account', id: '', title: 'Your account', text: 'You need an account for the tools.' },
	{
		slug: 'account',
		id: 'signing-in',
		title: 'Signing in',
		text: 'Open Log in or any tool. Choose Continue with Telegram or Continue with Google.'
	},
	{
		slug: 'maps',
		id: 'download',
		title: 'Downloading the map',
		text: 'Tap Export to get a picture. The picture keeps the colours of the channel.'
	}
];

describe('searchParts', () => {
	test('a match in the heading comes before one in the text', () => {
		const parts = [
			{ slug: 'a', id: 'x', title: 'Limits', text: 'Every export counts.' },
			{ slug: 'b', id: 'y', title: 'Export', text: 'Choose a size.' }
		];
		expect(searchParts(parts, 'export').map((hit) => hit.slug)).toEqual(['b', 'a']);
	});

	test('links lead to the section, or to the top of the guide', () => {
		expect(searchParts(PARTS, 'telegram')[0].href).toBe('/docs/account#signing-in');
		expect(searchParts(PARTS, 'need')[0].href).toBe('/docs/account');
	});

	test('every word has to be there', () => {
		expect(searchParts(PARTS, 'picture colours').map((hit) => hit.slug)).toEqual(['maps']);
		expect(searchParts(PARTS, 'picture zebra xylophone')).toEqual([]);
	});

	test('a question in whole words finds the section it is about', () => {
		expect(searchParts(PARTS, 'how can i export the map')[0].href).toBe('/docs/maps#download');
	});

	test('nothing fits', () => {
		expect(searchParts(PARTS, 'submarine')).toEqual([]);
		expect(searchParts(PARTS, '  ')).toEqual([]);
	});

	test('the limit is kept', () => {
		expect(searchParts(PARTS, 'the', 1)).toHaveLength(1);
	});
});

describe('snippet', () => {
	const text = `${'Before it there is a lot of text. '.repeat(8)}Tap the export button to save the picture. ${'After it there is even more. '.repeat(8)}`;

	test('shows the place of the match, cut between words', () => {
		const cut = snippet(text, 'export');
		expect(cut).toContain('export button');
		expect(cut.startsWith('…')).toBe(true);
		expect(cut.endsWith('…')).toBe(true);
		expect(cut.length).toBeLessThanOrEqual(152);
		for (const word of cut.slice(1, -1).split(' ')) expect(text).toContain(word);
	});

	test('prefers the place where more words of the query meet', () => {
		expect(
			snippet(`picture. ${'x '.repeat(120)}export the picture here`, 'export picture')
		).toContain('export the picture');
	});

	test('a short text is shown whole', () => {
		expect(snippet('Tap Export.', 'export')).toBe('Tap Export.');
		expect(snippet('Tap Export.', 'nothing')).toBe('Tap Export.');
	});

	test('goes where another way of marking finds the words', () => {
		const text = `an average ${'x '.repeat(120)}RAG run`;
		const whole = (value: string) =>
			value.split(/(RAG)/).map((part) => ({ text: part, hit: part === 'RAG' }));
		expect(snippet(text, 'rag', 60)).toContain('average');
		expect(snippet(text, 'rag', 60, whole)).toContain('RAG run');
	});
});

describe('readingMinutes', () => {
	test('counts words, not markup or flowcharts', () => {
		expect(readingMinutes('word '.repeat(440))).toBe(2);
		expect(
			readingMinutes(`${'word '.repeat(440)}\n\`\`\`mermaid\n${'a --> b '.repeat(900)}\n\`\`\``)
		).toBe(2);
		expect(readingMinutes('Short.')).toBe(1);
	});
});
