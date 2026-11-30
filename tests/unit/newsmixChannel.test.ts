import { describe, expect, test } from 'bun:test';
import { channelNote } from '../../frontend/src/lib/apps/newsmix/lib/channelNotes.js';
import { resolveChannelId } from '../../frontend/src/lib/apps/newsmix/lib/resolveChannel.js';

const sources = [
	{ channelId: -1001240262412, username: 'militaernews' },
	{ channelId: -1001369053241, username: 'blog_itisinteresting' }
];

describe('newsmix channel routes', () => {
	test('accepts numeric ids, @usernames and bare usernames', () => {
		expect(resolveChannelId('-1001240262412', sources)).toBe(-1001240262412);
		expect(resolveChannelId('@militaernews', sources)).toBe(-1001240262412);
		expect(resolveChannelId('MilitaerNews', sources)).toBe(-1001240262412);
		expect(resolveChannelId('blog_itisinteresting', sources)).toBe(-1001369053241);
		expect(resolveChannelId('unknown', sources)).toBeNull();
	});

	test('has editorial notes for known channels', () => {
		expect(channelNote('@MilitaerNews')?.heading).toBe('About MilitärNews');
		expect(channelNote('blog_itisinteresting')?.heading).toBe('About IT is interesting');
		expect(channelNote('unknown')).toBeNull();
	});
});
