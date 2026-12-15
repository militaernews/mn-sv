import { describe, expect, test } from 'bun:test';
import { storyLink, type StoryChannel } from '../../frontend/src/lib/newsmix/stories.js';

const channel = (over: Partial<StoryChannel> = {}): StoryChannel => ({
	channelId: 42,
	name: 'Front Report',
	username: 'frontreport',
	bias: 'UA',
	messageId: 777,
	postedAt: 1_790_000_000,
	...over
});

describe('story links', () => {
	test('a public channel links to its post on Telegram', () => {
		expect(storyLink(channel())).toBe('https://t.me/frontreport/777');
	});

	test('a channel without a handle links to its Newsmix page', () => {
		expect(storyLink(channel({ username: null }))).toBe('/newsmix/channel/42');
	});
});
