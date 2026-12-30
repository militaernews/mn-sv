import { describe, expect, test } from 'bun:test';
import {
	casesOf,
	changesOf,
	listChange,
	nextAfter,
	obstacle,
	telegramUrl,
	textChange,
	type Creation,
	type Edit
} from '../../frontend/src/lib/newsmix/review/cases.js';

const known = { listed: null, citedBy: 0, citations: 0, most: [] };
const creation = (id: number, createdAt: string): Creation => ({
	id,
	channelId: id,
	channelName: `Channel ${id}`,
	username: null,
	bias: '🇺🇦',
	invite: null,
	avatar: null,
	bloats: [],
	submittedBy: null,
	createdAt,
	known
});
const nothing = {
	channelName: null,
	username: null,
	bias: null,
	invite: null,
	avatar: null,
	bloats: null
};
const edit = (
	current: Partial<Edit['current']>,
	proposed: Partial<Edit['proposed']>,
	createdAt = '2026-12-20T10:00:00.000Z'
): Edit => ({
	id: 7,
	channelId: 42,
	submittedBy: 'someone',
	createdAt,
	current: { ...nothing, channelName: 'Front Report', ...current },
	proposed: { ...nothing, avatarChanged: false, ...proposed }
});

describe('casesOf', () => {
	test('puts what waits longest first and unknown dates last', () => {
		const list = casesOf(
			[creation(1, ''), creation(2, '2026-12-21T10:00:00.000Z')],
			[edit({}, { channelName: 'New' })]
		);
		expect(list.map((one) => one.key)).toEqual(['edit-7', 'new-2', 'new-1']);
		expect(list[0]).toMatchObject({ kind: 'edit', name: 'Front Report' });
		expect(list[2].sent).toBeNull();
	});

	test('falls back to the id of a channel without a name', () => {
		expect(casesOf([], [edit({ channelName: null }, {})])[0].name).toBe('42');
	});
});

test('obstacle names what keeps a channel out of the catalogue', () => {
	const of = (channelId: number | null, listed: number | null) =>
		obstacle(
			casesOf(
				[
					{
						...creation(1, ''),
						channelId,
						known: { ...known, listed: listed === null ? null : { channelId: listed, name: 'X' } }
					}
				],
				[]
			)[0]
		);
	expect(of(5, null)).toBeNull();
	expect(of(null, null)).toBe('no-id');
	expect(of(5, 5)).toBe('listed');
	// The same handle under another id: a moderator has to look, but it can be added.
	expect(of(5, 6)).toBeNull();
	expect(obstacle(casesOf([], [edit({}, {})])[0])).toBeNull();
});

describe('nextAfter', () => {
	const before = ['a', 'b', 'c', 'd'];
	test('takes the one behind, then the one before', () => {
		expect(nextAfter(before, ['a', 'c', 'd'], 'b')).toBe('c');
		expect(nextAfter(before, ['a', 'b', 'c'], 'd')).toBe('c');
		expect(nextAfter(before, ['a'], 'c')).toBe('a');
	});
	test('copes with an empty queue and with a queue that was replaced', () => {
		expect(nextAfter(before, [], 'a')).toBeNull();
		expect(nextAfter(before, ['x', 'y'], 'a')).toBe('x');
	});
});

describe('textChange', () => {
	test('keeps the words both versions share', () => {
		expect(textChange('Front Report', 'Front Report Daily')).toEqual({
			head: 'Front Report',
			gone: '',
			come: ' Daily',
			tail: ''
		});
		expect(textChange('old_name', 'new_name')).toEqual({
			head: '',
			gone: 'old',
			come: 'new',
			tail: '_name'
		});
	});
	test('never cuts a word or shares a word twice', () => {
		expect(textChange('Potomac Wire', 'Potomac Wave')).toMatchObject({
			gone: 'Wire',
			come: 'Wave'
		});
		expect(textChange('a a', 'a')).toEqual({ head: 'a', gone: ' a', come: '', tail: '' });
		expect(textChange('', 'Новини')).toMatchObject({ gone: '', come: 'Новини' });
	});
});

test('listChange keeps the new order and puts what drops out last', () => {
	expect(listChange(['UA', 'RU'], ['PL', 'UA'])).toEqual([
		{ value: 'PL', state: 'new' },
		{ value: 'UA', state: 'stays' },
		{ value: 'RU', state: 'gone' }
	]);
});

describe('changesOf', () => {
	test('names only what differs', () => {
		expect(changesOf(edit({}, { channelName: 'Front Report' }))).toEqual([]);
		expect(changesOf(edit({}, { channelName: 'Front', username: 'front' }))).toEqual([
			{ field: 'name', from: 'Front Report', to: 'Front' },
			{ field: 'username', from: null, to: 'front' }
		]);
	});
	test('reads flags and codes of a region alike, and minds the order', () => {
		expect(changesOf(edit({ bias: '🇺🇦' }, { bias: 'UA' }))).toEqual([]);
		expect(changesOf(edit({ bias: '🇺🇦🇷🇺' }, { bias: '🇷🇺🇺🇦' }))).toEqual([
			{ field: 'region', from: ['UA', 'RU'], to: ['RU', 'UA'] }
		]);
	});
	test('compares text filters with those in use', () => {
		expect(changesOf(edit({ bloats: ['a', 'b'] }, { bloats: ['b', 'a'] }))).toEqual([]);
		expect(changesOf(edit({ bloats: null }, { bloats: [] }))).toEqual([
			{ field: 'filters', from: null, to: [] }
		]);
	});
	test('shows a new picture and a removed one', () => {
		expect(changesOf(edit({ avatar: '/a' }, { avatarChanged: true, avatar: '/b' }))).toEqual([
			{ field: 'picture', from: '/a', to: '/b' }
		]);
		expect(changesOf(edit({ avatar: '/a' }, { avatarChanged: true, avatar: null }))).toEqual([
			{ field: 'picture', from: '/a', to: null }
		]);
	});
});

test('telegramUrl links handles and invite codes, never anything else', () => {
	expect(telegramUrl('@front_report', null)).toBe('https://t.me/front_report');
	expect(telegramUrl(null, 'AbCd-1234_x')).toBe('https://t.me/+AbCd-1234_x');
	expect(telegramUrl('', 'https://t.me/+mockinvite')).toBe('https://t.me/+mockinvite');
	expect(telegramUrl('', 'https://t.me/joinchat/AbCd1234')).toBe('https://t.me/+AbCd1234');
	expect(telegramUrl(null, 'javascript:alert(1)')).toBeNull();
	expect(telegramUrl(null, 'https://example.com/t.me')).toBeNull();
	expect(telegramUrl('a/b', null)).toBeNull();
	expect(telegramUrl(null, null)).toBeNull();
});
