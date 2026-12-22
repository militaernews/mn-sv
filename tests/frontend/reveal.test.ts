/** When an element fades in: small ones by their share, tall ones by what fits on a screen. */
import { describe, expect, test } from 'bun:test';
import { enoughVisible } from '#lib/reveal.js';

describe('enoughVisible', () => {
	test('a card needs its share to be on screen', () => {
		expect(enoughVisible(20, 200, 800, 0.15)).toBe(false);
		expect(enoughVisible(30, 200, 800, 0.15)).toBe(true);
	});

	test('a text of many screens appears although only a sliver of it fits', () => {
		// The MCP guide on a phone: 9,728 px of text on a screen of 800 px.
		expect(enoughVisible(330, 9728, 800, 0.15)).toBe(true);
		expect(enoughVisible(40, 9728, 800, 0.15)).toBe(false);
	});

	test('nothing visible is never enough', () => {
		expect(enoughVisible(0, 0, 800, 0.15)).toBe(false);
		expect(enoughVisible(0, 5000, 800, 0.15)).toBe(false);
	});
});
