import { describe, expect, test } from 'bun:test';
import { isChannelSort, sortChannels, sortedFigure } from '#lib/newsmix/sortChannels.js';

const rows = [
	{ name: 'Beta', cited: 5, posts: 100, subscribers: 8_000, perDay: 2 },
	{ name: 'alpha', cited: 30, posts: 40, subscribers: null },
	{ name: 'Gamma', cited: 12, posts: 250, subscribers: 5_000, perDay: 9.5 }
];

const names = (sort: Parameters<typeof sortChannels>[1]) =>
	sortChannels(rows, sort).map((row) => row.name);

describe('channel sorting', () => {
	test('accepts only the known sort values', () => {
		expect(isChannelSort('cited')).toBe(true);
		expect(isChannelSort('whatever')).toBe(false);
	});

	test('sorts by each figure, best first', () => {
		expect(names('subscribers')).toEqual(['Beta', 'Gamma', 'alpha']);
		expect(names('cited')).toEqual(['alpha', 'Gamma', 'Beta']);
		expect(names('posts')).toEqual(['Gamma', 'Beta', 'alpha']);
		// Never measured is not the same as silent, but there is nothing to rank it by.
		expect(names('active')).toEqual(['Gamma', 'Beta', 'alpha']);
	});

	test('sorts names case-insensitively', () => {
		expect(names('name')).toEqual(['alpha', 'Beta', 'Gamma']);
	});

	test('breaks ties by citations, then name, and leaves the input alone', () => {
		const tied = [
			{ name: 'Zeta', cited: 1, posts: 10, subscribers: 100 },
			{ name: 'Eta', cited: 9, posts: 10, subscribers: 100 }
		];
		expect(sortChannels(tied, 'posts').map((row) => row.name)).toEqual(['Eta', 'Zeta']);
		expect(tied.map((row) => row.name)).toEqual(['Zeta', 'Eta']);
	});

	test('sinks channels without subscribers', () => {
		expect(sortChannels(rows, 'subscribers').at(-1)?.name).toBe('alpha');
	});

	test('shows the figure the list is sorted by, and the handle for name', () => {
		const row = { name: 'x', cited: 7, posts: 90, subscribers: 500 };
		expect(sortedFigure('subscribers', row)).toEqual({ key: 'subscribers', value: 500 });
		expect(sortedFigure('cited', row)).toEqual({ key: 'cited', value: 7 });
		expect(sortedFigure('posts', row)).toEqual({ key: 'posts', value: 90 });
		expect(sortedFigure('active', { ...row, perDay: 3.5 })).toEqual({ key: 'active', value: 3.5 });
		expect(sortedFigure('active', row)).toEqual({ key: 'active', value: null });
		expect(sortedFigure('name', row)).toBeNull();
		// A missing figure is still a figure: the card shows a dash.
		expect(sortedFigure('subscribers', { ...row, subscribers: null })).toEqual({
			key: 'subscribers',
			value: null
		});
	});
});
