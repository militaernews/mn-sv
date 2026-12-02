import { describe, expect, test } from 'bun:test';
import { channelLink, channelPath } from '#lib/newsmix/links.js';

describe('channelPath', () => {
	test('prefers the handle and falls back to the id', () => {
		expect(channelPath(42, 'alpha')).toBe('/newsmix/channel/@alpha');
		expect(channelPath(-1001, null)).toBe('/newsmix/channel/-1001');
	});
});

describe('channelLink', () => {
	test('tracked sources open their Newsmix page', () => {
		expect(channelLink(42, 'alpha')).toEqual({
			href: '/newsmix/channel/@alpha',
			external: false
		});
		expect(channelLink(42, null, true)).toEqual({ href: '/newsmix/channel/42', external: false });
	});

	test('channels outside Newsmix open on Telegram, or nowhere without a handle', () => {
		expect(channelLink(900, 'outsider', false)).toEqual({
			href: 'https://t.me/outsider',
			external: true
		});
		expect(channelLink(900, null, false)).toBeNull();
	});
});
