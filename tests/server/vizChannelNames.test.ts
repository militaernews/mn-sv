import { describe, expect, test } from 'bun:test';
import { hitsWithUsernames, withUsername } from '#lib/server/viz/channelNames.js';

const link = (channel_id: number, channel_username: string | null = null) => ({
	channel_id,
	channel_username,
	message_id: 10548,
	posted_at: '2026-01-01T00:00:00Z'
});

const names = new Map([[-1001482614635, 'NYX_Memes']]);

describe('viz channel usernames', () => {
	test('fills a missing username from the newsmix channel list', () => {
		expect(withUsername(link(-1001482614635), names).channel_username).toBe('NYX_Memes');
	});

	test('keeps a username viz-rs already knows and leaves unknown channels private', () => {
		expect(withUsername(link(-1001482614635, 'other'), names).channel_username).toBe('other');
		expect(withUsername(link(-1009999999999), names).channel_username).toBeNull();
	});

	test('fills origin and backup of every hit', () => {
		const [hit] = hitsWithUsernames(
			[{ thumb_url: '/t.webp', score: 1, origin: link(-1001482614635), backup: null }],
			names
		);
		expect(hit.origin?.channel_username).toBe('NYX_Memes');
		expect(hit.backup).toBeNull();
	});

	test('returns the hits untouched when no usernames are known', () => {
		const hits = [{ thumb_url: '/t.webp', score: 1, origin: link(-1001482614635), backup: null }];
		expect(hitsWithUsernames(hits, new Map())).toBe(hits);
	});

	test('keeps the original link when its channel is not in the list', () => {
		const original = link(-1009999999999);
		expect(withUsername(original, names)).toBe(original);
	});
});
