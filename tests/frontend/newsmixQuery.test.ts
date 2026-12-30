import { describe, expect, test } from 'bun:test';
import * as v from 'valibot';
import { filterCount, fold, isFiltered, parseQuery, queryHref } from '#lib/newsmix/query.js';
import { channelRefs } from '#lib/newsmix/recentChannels.js';
import { flagToCode, regionFlag, regionName } from '#lib/newsmix/regions.js';
import {
	cleanInvite,
	cleanUsername,
	fullChannelId,
	newChannelSchema,
	readChannel
} from '#lib/newsmix/channelForm.js';

describe('newsmix query', () => {
	test('browsing defaults to most cited, searching to relevance', () => {
		expect(parseQuery(new URLSearchParams())).toEqual({
			q: '',
			region: '',
			lang: '',
			kind: '',
			official: false,
			sort: 'cited'
		});
		expect(parseQuery(new URLSearchParams('q=front')).sort).toBe('relevance');
		expect(parseQuery(new URLSearchParams('q=front&sort=name')).sort).toBe('name');
		expect(parseQuery(new URLSearchParams('sort=bogus')).sort).toBe('cited');
	});

	test('accepts the legacy name and bias parameters', () => {
		expect(parseQuery(new URLSearchParams('name=map&bias=🇺🇦'))).toMatchObject({
			q: 'map',
			region: 'UA'
		});
		expect(parseQuery(new URLSearchParams('region=SD,RU'))).toMatchObject({ region: 'SD RU' });
	});

	test('links leave out defaults and round-trip', () => {
		expect(queryHref('/newsmix', parseQuery(new URLSearchParams()))).toBe('/newsmix');
		expect(queryHref('/newsmix', parseQuery(new URLSearchParams('q=front')))).toBe(
			'/newsmix?q=front'
		);
		const query = {
			q: 'a b',
			region: 'GB',
			lang: 'English',
			kind: 'osint',
			official: true,
			sort: 'posts' as const
		};
		const href = queryHref('/newsmix', query);
		expect(parseQuery(new URL(href, 'http://x').searchParams)).toEqual(query);
		expect(isFiltered(query)).toBe(true);
		expect(filterCount(query)).toBe(4);
		const none = { ...query, q: '', region: '', lang: '', kind: '', official: false };
		expect(isFiltered(none)).toBe(false);
		expect(isFiltered({ ...none, official: true })).toBe(true);
	});

	test('folds case and accents', () => {
		expect(fold('MilitärNews')).toBe('militarnews');
	});
});

describe('recently opened channels', () => {
	test('takes ids and handles from the visited pages, each once', () => {
		const pages = [
			'/newsmix/channel/@frontreport',
			'/newsmix/stats',
			'/newsmix/channel/42?history=7d',
			'/newsmix/channel/%40frontreport',
			'/newsmix/channel/new',
			'/docs/newsmix'
		].map((href) => ({ href }));
		expect(channelRefs(pages)).toEqual(['@frontreport', '42']);
		expect(channelRefs(pages, 1)).toEqual(['@frontreport']);
		expect(channelRefs([])).toEqual([]);
	});
});

describe('newsmix regions', () => {
	test('turns flags into codes and localised names', () => {
		expect(flagToCode('🇺🇦')).toBe('UA');
		expect(flagToCode('Ukraine')).toBeNull();
		expect(regionName('🇺🇦', 'en')).toBe('Ukraine');
		expect(regionName('🇩🇪', 'de')).toBe('Deutschland');
		expect(regionName('Somewhere', 'en')).toBe('Somewhere');
		expect(regionFlag('🇬🇧')).toBe('🇬🇧');
		expect(regionFlag('Ukraine')).toBeNull();
	});
});

describe('newsmix channel form', () => {
	test('cleans usernames and invites', () => {
		expect(cleanUsername(' @front ')).toBe('front');
		expect(cleanUsername('')).toBeNull();
		expect(cleanInvite('https://t.me/+AbC_12-x')).toBe('AbC_12-x');
		expect(cleanInvite('t.me/joinchat/AbC')).toBe('AbC');
		expect(cleanInvite('+AbC')).toBe('AbC');
		expect(cleanInvite('AbC')).toBe('AbC');
		expect(cleanInvite('  ')).toBeNull();
	});

	test('reads ids and handles from what people paste', () => {
		const id = { channelId: '-1001240262412' };
		for (const text of [
			'https://t.me/c/1240262412/55',
			'-1001240262412',
			'1001240262412',
			'1240262412',
			'-1240262412',
			'tg://privatepost?channel=1240262412&post=55',
			'https://web.telegram.org/a/#-1001240262412',
			'https://web.telegram.org/k/#-1240262412'
		])
			expect(readChannel(text)).toEqual(id);
		for (const text of [
			'https://t.me/militaernews',
			' @militaernews ',
			't.me/s/militaernews?before=12',
			'https://t.me/militaernews/8412?single',
			'https://telegram.me/militaernews',
			'https://militaernews.t.me',
			'tg://resolve?domain=militaernews&post=3',
			'https://web.telegram.org/k/#@militaernews',
			'Have a look: https://t.me/militaernews'
		])
			expect(readChannel(text)).toEqual({ username: 'militaernews' });
		for (const text of [
			'https://t.me/+AbC_1-x',
			't.me/joinchat/AbC_1-x',
			'tg://join?invite=AbC_1-x'
		])
			expect(readChannel(text)).toEqual({ invite: 'AbC_1-x' });
	});

	test('names and links to other things are no channel', () => {
		for (const text of [
			'',
			'Front Report',
			'frontreport',
			'https://t.me/addstickers/Tanks',
			'https://t.me/share/url?url=x',
			'https://example.com/channel',
			'https://t.me/'
		])
			expect(readChannel(text)).toBeNull();
	});

	test('ids get the prefix Telegram leaves out', () => {
		expect(fullChannelId('1240262412')).toBe('-1001240262412');
		expect(fullChannelId('-1001240262412')).toBe('-1001240262412');
		// Too short for a channel: nothing to repair.
		expect(fullChannelId(' 42 ')).toBe('42');
	});

	test('private channels need an invite', () => {
		const base = { channelId: '-1001', channelName: 'X', bias: '🇺🇦' };
		expect(v.safeParse(newChannelSchema, { ...base, username: 'x' }).success).toBe(true);
		expect(v.safeParse(newChannelSchema, { ...base, invite: 'AbC' }).success).toBe(true);
		const missing = v.safeParse(newChannelSchema, base);
		expect(missing.success).toBe(false);
		expect(missing.issues?.[0].path?.map((item) => item.key)).toEqual(['invite']);
		expect(
			v.safeParse(newChannelSchema, { ...base, channelId: 'abc', username: 'x' }).success
		).toBe(false);
	});
});
