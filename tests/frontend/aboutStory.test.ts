import { describe, expect, test } from 'bun:test';
import { ABOUT_STORY } from '#lib/aboutStory.js';

describe('about story', () => {
	test('both languages have a headline, lead and the who, what and why texts', () => {
		for (const locale of ['de', 'en'] as const) {
			const story = ABOUT_STORY[locale];
			expect(story.headline).not.toBe('');
			expect(story.lead).not.toBe('');
			for (const part of [story.who, story.what, story.why]) {
				expect(part.length).toBeGreaterThan(0);
				for (const paragraph of part) expect(paragraph).not.toBe('');
			}
		}
	});

	test('the two languages are different', () => {
		expect(ABOUT_STORY.de.headline).not.toBe(ABOUT_STORY.en.headline);
		expect(ABOUT_STORY.de.who[0]).not.toBe(ABOUT_STORY.en.who[0]);
		expect(ABOUT_STORY.de.what[0]).not.toBe(ABOUT_STORY.en.what[0]);
		expect(ABOUT_STORY.de.why[0]).not.toBe(ABOUT_STORY.en.why[0]);
	});
});
