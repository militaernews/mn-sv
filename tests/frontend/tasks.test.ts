/** The task search on the home page: a wish in plain words leads to the right tool. */
import { describe, expect, test } from 'bun:test';
import { rankWish } from '#lib/paletteSearch.js';
import { TASKS } from '#lib/tasks.js';

const entries = TASKS.map((task) => ({
	id: task.id,
	title: task.label(),
	text: `${task.project.text.en.name} ${task.project.text.en.tagline}`,
	keywords: task.keywords
}));
const first = (query: string) => rankWish(entries, query)[0]?.id;

describe('task search', () => {
	test('every task has a tool and an address', () => {
		expect(TASKS.length).toBeGreaterThanOrEqual(15);
		expect(new Set(TASKS.map((task) => task.id)).size).toBe(TASKS.length);
		for (const task of TASKS) expect(task.href).toMatch(/^(\/|https:\/\/)/);
	});

	test('understands a sentence, with words that fit nowhere', () => {
		expect(first('check where a photo is from')).toBe('source');
		expect(first('i want to make a map of the front')).toBe('map');
		expect(first('how can I block spammers')).toBe('spam');
	});

	test('understands German and Ukrainian', () => {
		expect(first('Ich möchte ein Foto prüfen')).toBe('source');
		expect(first('Karten')).toBe('map');
		expect(first('реклама')).toBe('advert');
	});

	test('finds a tool by its name', () => {
		expect(first('viz')).toBe('source');
		expect(first('tartaros')).toBe('spam');
	});

	test('admits when nothing fits', () => {
		expect(rankWish(entries, 'banana bread')).toEqual([]);
		expect(rankWish(entries, '   ')).toEqual([]);
	});
});
