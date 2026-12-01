import { describe, expect, test } from 'bun:test';
import { adminInfo, networkNode, publicSource } from '#lib/server/newsmix/visibility.js';

const row = {
	channelId: 42,
	channelName: 'Front Report',
	displayName: 'Front',
	username: 'front',
	bias: 'ua',
	language: 'en',
	invite: null,
	avatar: 'file-1',
	rating: 7,
	isActive: true,
	isSpread: false,
	destination: 3,
	destinationName: 'Ukraine',
	accountName: 'Collector 2',
	apiId: 99,
	phoneNumber: '+490000000'
};

const INTERNAL = [
	'rating',
	'isActive',
	'isSpread',
	'destination',
	'destinationName',
	'accountName',
	'apiId',
	'phoneNumber'
];

describe('newsmix channel visibility', () => {
	test('admin info is withheld from non-admins', () => {
		expect(adminInfo(row, false)).toBeNull();
		expect(adminInfo(row, true)).toEqual({
			rating: 7,
			isActive: true,
			isSpread: false,
			destinationName: 'Ukraine',
			accountName: 'Collector 2'
		});
	});

	test('network nodes carry no internal fields for non-admins', () => {
		const node = networkNode(row, { posts: 1, cited: 2, citing: 3 }, false);
		for (const key of INTERNAL) expect(node).not.toHaveProperty(key);
		expect(node).toMatchObject({ channelId: 42, posts: 1, cited: 2, citing: 3 });
	});

	test('admins also get the rating on network nodes', () => {
		expect(networkNode(row, { posts: 0, cited: 0, citing: 0 }, true)).toHaveProperty('rating', 7);
	});

	test('public sources drop every internal field', () => {
		const source = publicSource(row)!;
		for (const key of INTERNAL) expect(source).not.toHaveProperty(key);
		expect(source.username).toBe('front');
		expect(publicSource(null)).toBeNull();
	});
});
