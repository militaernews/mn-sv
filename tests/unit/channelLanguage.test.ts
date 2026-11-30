import { describe, expect, test } from 'bun:test';
import { channelLanguage } from '../../frontend/src/lib/apps/newsmix/lib/languages.js';

describe('channel language', () => {
	test('uses the stored value when present', () => {
		expect(channelLanguage('militaernews', 'Ukrainian')).toBe('Ukrainian');
	});

	test('falls back to known channels', () => {
		expect(channelLanguage('militaernews')).toBe('German');
		expect(channelLanguage('@blog_itisinteresting')).toBe('German/English');
		expect(channelLanguage('unknown')).toBeNull();
	});
});
