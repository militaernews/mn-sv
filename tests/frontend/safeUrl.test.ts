import { describe, expect, test } from 'bun:test';
import { httpUrl } from '#lib/safeUrl.js';

describe('httpUrl', () => {
	test('keeps web links', () => {
		expect(httpUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
		expect(httpUrl('http://example.com')).toBe('http://example.com/');
	});

	test('drops links that could run script or are not URLs', () => {
		for (const value of [
			'javascript:alert(1)',
			' JavaScript:alert(1)',
			'java\tscript:alert(1)',
			'data:text/html,<script>alert(1)</script>',
			'vbscript:x',
			'/relative',
			'',
			null,
			undefined
		]) {
			expect(httpUrl(value)).toBeUndefined();
		}
	});
});
