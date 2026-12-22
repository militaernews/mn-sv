/** Reading progress of the guides: what is stored and what is offered next. */
import { describe, expect, test } from 'bun:test';
import { advance, isBegun, nextUnread, parseProgress, unfinished } from '#lib/docReading.js';

describe('advance', () => {
	test('remembers the furthest point, not the current one', () => {
		const far = advance(undefined, 62.4, 'limits');
		expect(far).toEqual({ far: 62, at: 'limits' });
		expect(advance(far, 20, 'start')).toEqual({ far: 62, at: 'start' });
	});

	test('stays between 0 and 100 and keeps "read"', () => {
		expect(advance({ far: 100, done: true }, 250)).toEqual({ far: 100, done: true });
		expect(advance(undefined, -5).far).toBe(0);
	});
});

describe('parseProgress', () => {
	test('drops what does not belong there', () => {
		const raw = JSON.stringify({
			viz: { far: 40, at: 'tags', other: 1 },
			maps: { far: 400, done: true },
			chart: { far: 'all' },
			mcp: null
		});
		expect(parseProgress(raw)).toEqual({
			viz: { far: 40, at: 'tags' },
			maps: { far: 100, done: true }
		});
	});

	test('survives broken storage', () => {
		for (const raw of [null, '', '{', '[]', '"text"', '5']) expect(parseProgress(raw)).toEqual({});
	});
});

describe('what to read next', () => {
	const docs = ['start', 'account', 'plans', 'viz'].map((slug) => ({ slug }));

	test('goes on with the guide that was left half read', () => {
		const progress = { start: { far: 100, done: true }, plans: { far: 30 }, viz: { far: 2 } };
		expect(unfinished(['viz', 'start', 'plans'], progress)).toBe('plans');
		expect(unfinished(['start'], progress)).toBeUndefined();
		expect(isBegun(progress.viz)).toBe(false);
	});

	test('the next unread guide follows the open one and then starts from the top', () => {
		const progress = { account: { far: 100, done: true } };
		expect(nextUnread(docs, progress, 'start')?.slug).toBe('plans');
		expect(nextUnread(docs, progress, 'viz')?.slug).toBe('start');
		expect(nextUnread(docs, progress)?.slug).toBe('start');
	});

	test('nothing is left when all are read', () => {
		const all = Object.fromEntries(docs.map((doc) => [doc.slug, { far: 100, done: true }]));
		expect(nextUnread(docs, all, 'start')).toBeUndefined();
	});
});
