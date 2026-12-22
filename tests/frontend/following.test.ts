/** Which section of a long text somebody is reading. */
import { describe, expect, test } from 'bun:test';
import { readingLine, sectionAt } from '#lib/following.js';

describe('the section being read', () => {
	test('is the last one above the line', () => {
		expect(sectionAt([-300, 80, 500], 100)).toBe(1);
		expect(sectionAt([200, 500], 100)).toBe(0);
	});

	test('the line reaches the bottom of the screen with the end of the text', () => {
		expect(readingLine(0, 120, 800)).toBe(120);
		expect(readingLine(1, 120, 800)).toBe(800);
		// The last heading may stay in the lower half: at the end it still counts.
		expect(sectionAt([-900, 300, 650], readingLine(1, 120, 800))).toBe(2);
	});
});
