import { describe, expect, test } from 'bun:test';
import {
	hitChannelIds,
	hitsWithChannels,
	withChannel,
	type ChannelDirectory
} from '#lib/server/viz/channelNames.js';
import type { SearchHit } from '#lib/viz/SearchHit.js';

const directory: ChannelDirectory = new Map([
	[42, { name: 'Front Report', username: 'frontreport', avatar: '/newsmix/api/avatar/aa' }],
	[43, { name: 'Map Watch', username: null, avatar: null }]
]);

const link = (channel_id: number, channel_username: string | null = null) => ({
	channel_id,
	channel_username,
	message_id: 5,
	posted_at: '2024-06-04T05:46:40Z'
});

const hit = (
	origin: ReturnType<typeof link> | null,
	backup: ReturnType<typeof link> | null
): SearchHit => ({
	item_id: 1,
	thumb_url: '',
	score: 1,
	origin,
	backup
});

describe('viz channel directory', () => {
	test('fills name, username and avatar a link is missing', () => {
		expect(withChannel(link(42), directory)).toMatchObject({
			channel_username: 'frontreport',
			channel_name: 'Front Report',
			channel_avatar: '/newsmix/api/avatar/aa'
		});
	});

	test('keeps the username viz already knew', () => {
		expect(withChannel(link(42, 'other'), directory).channel_username).toBe('other');
	});

	test('leaves channels the directory does not know untouched', () => {
		const unknown = link(99);
		expect(withChannel(unknown, directory)).toBe(unknown);
	});

	test('a source without a username gets its name but no handle', () => {
		expect(withChannel(link(43), directory)).toMatchObject({
			channel_name: 'Map Watch',
			channel_username: null
		});
	});

	test('collects every channel id of the hits and enriches origin and backup', () => {
		const hits = [hit(link(42), link(43))];
		expect(hitChannelIds(hits).sort()).toEqual([42, 43]);
		const [enriched] = hitsWithChannels(hits, directory);
		expect(enriched.origin?.channel_name).toBe('Front Report');
		expect(enriched.backup?.channel_name).toBe('Map Watch');
	});

	test('without a directory the hits are returned as they are', () => {
		const hits = [hit(link(42), null)];
		expect(hitsWithChannels(hits, new Map())).toBe(hits);
	});
});
