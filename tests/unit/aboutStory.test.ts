import { describe, expect, test } from 'bun:test';
import { ABOUT_STORY } from '../../frontend/src/lib/aboutStory.js';

describe('about story', () => {
	test('both languages have a headline, lead and two sections', () => {
		for (const locale of ['de', 'en'] as const) {
			const story = ABOUT_STORY[locale];
			expect(story.headline).not.toBe('');
			expect(story.lead).not.toBe('');
			expect(story.sections).toHaveLength(2);
			for (const section of story.sections) {
				expect(section.title).not.toBe('');
				expect(section.paragraphs.length).toBeGreaterThan(0);
			}
		}
	});

	test('the two languages are different', () => {
		expect(ABOUT_STORY.de.headline).not.toBe(ABOUT_STORY.en.headline);
		expect(ABOUT_STORY.de.sections[0].paragraphs[0]).not.toBe(
			ABOUT_STORY.en.sections[0].paragraphs[0]
		);
	});
});
