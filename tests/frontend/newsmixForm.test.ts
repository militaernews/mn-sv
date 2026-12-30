import { describe, expect, test } from 'bun:test';
import { nextAvatar } from '#lib/newsmix/channelForm.js';
import { applyCuts } from '#lib/newsmix/form/cuts.js';
import { editedKeys } from '#lib/newsmix/form/edits.js';
import { fillIn, questionFor, takeOver, type IdentityKey } from '#lib/newsmix/form/lookup.js';

const auto = (...keys: IdentityKey[]) => new Set(keys);

describe('looking a channel up', () => {
	test('asks once there is something to go by', () => {
		expect(questionFor({})).toBe('');
		expect(questionFor({ username: '@x', channelName: 'ab' })).toBe('');
		expect(questionFor({ username: '@front', channelId: '1240262412' })).toBe(
			'id=-1001240262412&username=front'
		);
		expect(questionFor({}, 'Kherson Observer')).toBe('name=Kherson+Observer');
		expect(questionFor({ channelName: 'Typed' }, 'searched')).toBe('name=Typed');
	});

	test('does not ask because of what an answer has filled in', () => {
		const values = { username: 'front', channelId: '-1001', channelName: 'Front' };
		expect(questionFor(values, '', auto('channelId', 'channelName'))).toBe('username=front');
		expect(questionFor(values, 'words', auto('channelName', 'username'))).toBe(
			'id=-1001&name=words'
		);
	});

	test('another link takes away the last one and what it had filled in', () => {
		const values = { username: 'old', channelId: '-1001', channelName: 'Mine' };
		const old = { username: 'old' };
		expect(takeOver(values, auto('channelId'), { username: 'new' }, old)).toEqual({
			username: 'new',
			channelId: ''
		});
		expect(takeOver(values, auto('channelName'), { channelId: '-1002' }, old)).toEqual({
			username: '',
			channelName: '',
			channelId: '-1002'
		});
		// Emptied, or turned into a name.
		expect(takeOver(values, auto('channelId'), null, old)).toEqual({ username: '', channelId: '' });
		// Edited by hand since: that stays.
		expect(takeOver({ username: 'typed' }, auto(), null, old)).toEqual({});
	});

	test('the same link again changes nothing', () => {
		const values = { username: 'old', channelId: '-1001' };
		const old = { username: 'old' };
		expect(takeOver(values, auto('channelId'), old, old)).toEqual({});
		expect(takeOver(values, auto(), old, null)).toEqual({ username: 'old' });
		// Unless the field was edited since.
		expect(takeOver({ username: '' }, auto(), old, old)).toEqual({ username: 'old' });
	});

	test('fills gaps, never what somebody typed', () => {
		const seen = { channelId: 900, name: 'Outside', username: 'outside' };
		expect(fillIn({ username: 'Outside', channelName: '' }, auto(), seen)).toEqual({
			next: { channelId: '900', channelName: 'Outside' },
			auto: auto('channelId', 'channelName')
		});
		expect(fillIn({ channelName: 'Typed' }, auto(), seen).next).not.toHaveProperty('channelName');
		expect(fillIn({}, auto(), { ...seen, username: null }).next).not.toHaveProperty('username');
		// Emptied on purpose.
		expect(fillIn({}, auto(), seen, auto('username')).next).not.toHaveProperty('username');
	});

	test('what was filled in follows the channel', () => {
		const values = { username: 'next', channelId: '900', channelName: 'Outside' };
		const seen = { channelId: 901, name: 'Next', username: 'next' };
		expect(fillIn(values, auto('channelId', 'channelName'), seen)).toEqual({
			next: { channelId: '901', channelName: 'Next' },
			auto: auto('channelId', 'channelName')
		});
		// Nothing is known about the new one: the values of the old one are wrong then.
		expect(fillIn(values, auto('channelId'), null)).toEqual({
			next: { channelId: '' },
			auto: auto()
		});
	});
});

describe('texts cut from posts', () => {
	const cut = (post: string, ...texts: string[]) => {
		const { parts, passes } = applyCuts(post, texts);
		return [parts.map((part) => (part.cut ? `[${part.text}]` : part.text)).join(''), passes];
	};

	test('finds every place, whatever the capitals', () => {
		expect(cut('Report. JOIN US now. Join us', 'join us')).toEqual([
			'Report. [JOIN US] now. [Join us]',
			true
		]);
	});

	test('takes the texts literally and ignores markup in them', () => {
		expect(cut('Join us | t.me/x (now)', 'Join us\\|now')).toEqual([
			'Join us | t.me/x (now)',
			false
		]);
		expect(cut('Follow (now)', '(now)')).toEqual(['Follow [(now)]', true]);
		expect(cut('Subscribe to Example', 'Subscribe to <b>Example</b>')).toEqual([
			'[Subscribe to Example]',
			true
		]);
	});

	test('cuts either alternative of a pipe pattern and keeps escaped pipes literal', () => {
		expect(cut('Alpha report from the front', 'Alpha|Beta')).toEqual([
			'[Alpha] report from the front',
			true
		]);
		expect(cut('Beta report from the front', 'Alpha|Beta')).toEqual([
			'[Beta] report from the front',
			true
		]);
		expect(cut('Other report', 'Alpha|Beta')).toEqual(['Other report', false]);
		expect(cut('Alpha|Beta report', 'Alpha\\|Beta')).toEqual(['[Alpha|Beta] report', true]);
		expect(cut('Alpha report', 'Alpha\\|Beta')).toEqual(['Alpha report', false]);
	});

	test('a post without any of them is not passed on', () => {
		expect(cut('Only news', 'Join us', 'Subscribe')).toEqual(['Only news', false]);
		expect(cut('Only news')).toEqual(['Only news', true]);
		expect(cut('Only news', '  ')).toEqual(['Only news', true]);
	});
});

test('editedKeys lists what differs, in order', () => {
	const before = { name: 'A', invite: null, on: false, cuts: ['x'], note: '' };
	expect(
		editedKeys(before, { name: 'A ', invite: '', on: true, cuts: ['x', 'y'] }, [
			'name',
			'cuts',
			'invite',
			'note',
			'on'
		])
	).toEqual(['cuts', 'on']);
});

test('the picture of an edit is unchanged, removed or replaced', () => {
	expect(nextAvatar(null, 'f1')).toBeNull();
	expect(nextAvatar(undefined, 'f1')).toBeNull();
	expect(nextAvatar('f1', 'f1')).toBeNull();
	expect(nextAvatar('', 'f1')).toBe('');
	expect(nextAvatar('', null)).toBeNull();
	expect(nextAvatar('g2', 'f1')).toBe('g2');
	expect(nextAvatar('g2', null)).toBe('g2');
});
