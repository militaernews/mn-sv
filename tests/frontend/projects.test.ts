import { describe, expect, test } from 'bun:test';
import { projectForPath } from '#lib/projects.js';

describe('projectForPath', () => {
	test('finds the tool behind a path and its subpages', () => {
		expect(projectForPath('/viz')?.id).toBe('viz');
		expect(projectForPath('/viz/history/123')?.id).toBe('viz');
		expect(projectForPath('/newsmix?q=ukraine')?.id).toBe('newsmix');
	});

	test('the longest href wins', () => {
		// /socmed/converters belongs to SocMed, not to a shorter prefix.
		expect(projectForPath('/socmed/converters')?.id).toBe('socmed');
	});

	test('unknown paths and the root match nothing', () => {
		expect(projectForPath('/')).toBeUndefined();
		expect(projectForPath('/unknown')).toBeUndefined();
	});
});
