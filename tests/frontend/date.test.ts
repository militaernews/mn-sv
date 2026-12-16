import { describe, expect, test } from 'bun:test';
import { formatDate, formatDateTime } from '#lib/date.js';

describe('formatDate', () => {
	test('a bare day keeps its date in every time zone', () => {
		expect(formatDate('2026-12-08')).toBe('08 DEC 2026');
	});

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

describe('formatDateTime', () => {
	test('formats a timestamp with an English month and 24-hour time', () => {
		expect(formatDateTime('2026-11-26T22:15:00')).toBe('26 NOV 2026, 22:15');
		expect(formatDateTime(new Date(2026, 10, 26, 22, 15))).toBe('26 NOV 2026, 22:15');
	});

	test('keeps text dates and empty values unchanged', () => {
		expect(formatDateTime('Earlier in November 2026')).toBe('Earlier in NOV 2026');
		expect(formatDateTime(null)).toBe('');
	});
});

test('formats dates embedded in a sentence', () => {
	expect(formatDate('Zuletzt aktualisiert: 28. November 2026')).toBe(
		'Zuletzt aktualisiert: 28 NOV 2026'
	);
	expect(formatDate('Last updated: 28 November 2026')).toBe('Last updated: 28 NOV 2026');
});

test('zero and missing dates render as nothing, not 1970', () => {
	expect(formatDate(0)).toBe('');
	expect(formatDateTime(0)).toBe('');
	expect(formatDate(null)).toBe('');
	expect(formatDateTime('')).toBe('');
});

test('epoch seconds and milliseconds both parse', () => {
	const seconds = 1_797_452_005;
	expect(formatDate(seconds)).toBe(formatDate(seconds * 1000));
	expect(formatDateTime(seconds)).toBe(formatDateTime(seconds * 1000));
	expect(formatDate(seconds)).not.toContain('1970');
});
