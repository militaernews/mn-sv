import { describe, expect, test } from 'bun:test';
import {
	channelLabel,
	channelTitle,
	hitKey,
	messageUrl,
	primaryLink,
	type Link,
	type SearchHit
} from '#lib/viz/SearchHit.js';

const link = (over: Partial<Link> = {}): Link => ({
	channel_id: -1001482614635,
	channel_username: 'NYX_Memes',
	message_id: 10548,
	posted_at: '2026-01-01T00:00:00Z',
	...over
});

const hit = (over: Partial<SearchHit> = {}): SearchHit => ({
	thumb_url: '/viz/api/thumbs/abc.webp',
	score: 0.9,
	origin: null,
	backup: null,
	...over
});

describe('viz search hit links', () => {
	test('builds message links for public and private channels', () => {
		expect(messageUrl(link())).toBe('https://t.me/NYX_Memes/10548');
		expect(messageUrl(link({ channel_id: -1001234567890, channel_username: null }))).toBe(
			'https://t.me/c/1234567890/10548'
		);
	});

	test('labels channels and handles a hit without a link', () => {
		expect(channelLabel(link())).toBe('@NYX_Memes');
		expect(channelLabel(link({ channel_username: null }))).toBe('Private channel');
		expect(channelLabel(null)).toBe('Unknown channel');
	});

	test('titles prefer the display name and fall back to the handle', () => {
		expect(channelTitle(link({ channel_name: 'NYX Memes' }))).toBe('NYX Memes');
		expect(channelTitle(link({ channel_name: null }))).toBe('@NYX_Memes');
		expect(channelTitle(link({ channel_name: '', channel_username: null }))).toBe(
			'Private channel'
		);
		expect(channelTitle(null)).toBe('Unknown channel');
	});

	test('prefers the origin post and falls back to the backup copy', () => {
		const origin = link();
		const backup = link({ channel_username: 'backup', message_id: 1 });
		expect(primaryLink(hit({ origin, backup }))).toBe(origin);
		expect(primaryLink(hit({ backup }))).toBe(backup);
		expect(primaryLink(hit())).toBeNull();
	});

	test('keys a result by its content-addressed thumbnail', () => {
		expect(hitKey(hit({ thumb_url: '/viz/api/thumbs/x.webp' }))).toBe('/viz/api/thumbs/x.webp');
	});
});
