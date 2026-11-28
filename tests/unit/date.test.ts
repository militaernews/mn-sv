import { describe, expect, test } from 'bun:test';
import { formatDate } from '../../src/lib/date.js';

describe('formatDate', () => {
	test('formats full dates with an uppercase English month', () => {
		expect(formatDate('28 November 2026')).toBe('28 NOV 2026');
		expect(formatDate('2026-11-28')).toBe('28 NOV 2026');
		expect(formatDate(new Date('2026-01-05T12:00:00Z'))).toBe('05 JAN 2026');
	});

	test('uses English months in German headings', () => {
		expect(formatDate('Earlier in November 2026')).toBe('Earlier in NOV 2026');
		expect(formatDate('Im Dezember 2025')).toBe('Im DEC 2025');
	});

	test('handles missing values', () => {
		expect(formatDate('')).toBe('');
		expect(formatDate(null)).toBe('');
		expect(formatDate(undefined)).toBe('');
	});
});

test('formats dates embedded in a sentence', () => {
	expect(formatDate('Zuletzt aktualisiert: 28. November 2026')).toBe(
		'Zuletzt aktualisiert: 28 NOV 2026'
	);
	expect(formatDate('Last updated: 28 November 2026')).toBe('Last updated: 28 NOV 2026');
});
