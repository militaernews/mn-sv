import { describe, expect, test } from 'bun:test';
import { channelLink, channelPath } from '#lib/newsmix/links.js';

describe('channelPath', () => {
	test('prefers the handle and falls back to the id', () => {
		expect(channelPath(42, 'alpha')).toBe('/newsmix/channel/@alpha');
		expect(channelPath(-1001, null)).toBe('/newsmix/channel/-1001');
	});
});

describe('channelLink', () => {
	test('every channel opens its Newsmix page first', () => {
		expect(channelLink(42, 'alpha')).toEqual({
			href: '/newsmix/channel/@alpha',
			external: false
		});
		expect(channelLink(42, null)).toEqual({ href: '/newsmix/channel/42', external: false });
		// Also channels outside Newsmix: Telegram is only linked from that page.
		expect(channelLink(900, 'outsider')).toEqual({
			href: '/newsmix/channel/@outsider',
			external: false
		});
		expect(channelLink(900, null)).toEqual({ href: '/newsmix/channel/900', external: false });
	});
});
