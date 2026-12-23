import { describe, expect, test } from 'bun:test';
import * as v from 'valibot';
import { filterCount, fold, isFiltered, parseQuery, queryHref } from '#lib/newsmix/query.js';
import { channelRefs } from '#lib/newsmix/recentChannels.js';
import { flagToCode, regionFlag, regionName } from '#lib/newsmix/regions.js';
import {
	cleanInvite,
	cleanUsername,
	newChannelSchema,
	parseChannelLink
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
			region: '🇺🇦'
		});
	});

	test('links leave out defaults and round-trip', () => {
		expect(queryHref('/newsmix', parseQuery(new URLSearchParams()))).toBe('/newsmix');
		expect(queryHref('/newsmix', parseQuery(new URLSearchParams('q=front')))).toBe(
			'/newsmix?q=front'
		);
		const query = {
			q: 'a b',
			region: '🇬🇧',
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

	test('reads ids and handles from pasted links', () => {
		expect(parseChannelLink('https://t.me/c/1240262412/55')).toEqual({
			channelId: '-1001240262412'
		});
		expect(parseChannelLink('-1001240262412')).toEqual({ channelId: '-1001240262412' });
		expect(parseChannelLink('1240262412')).toEqual({ channelId: '-1001240262412' });
		expect(parseChannelLink('https://t.me/militaernews')).toEqual({ username: 'militaernews' });
		expect(parseChannelLink('@militaernews')).toEqual({ username: 'militaernews' });
		expect(parseChannelLink('https://t.me/+AbC')).toBeNull();
		expect(parseChannelLink('')).toBeNull();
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
