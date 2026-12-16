import { describe, expect, test } from 'bun:test';
import { confirmsDelete, DELETE_PHRASE, passStillRuns } from '#lib/account.js';

describe('account deletion', () => {
	test('only the confirmation phrase allows it', () => {
		expect(confirmsDelete('')).toBe(false);
		expect(confirmsDelete('delete')).toBe(false);
		expect(confirmsDelete('DELETE')).toBe(false);
		expect(confirmsDelete('DELETE ME please')).toBe(false);
		expect(confirmsDelete('DELETE ME')).toBe(true);
		// Case and outer spaces are forgiven, nothing else.
		expect(confirmsDelete('  delete me  ')).toBe(true);
		expect(confirmsDelete('DELETEME')).toBe(false);
		expect(DELETE_PHRASE).toBe('DELETE ME');
	});

	test('a pass that still runs is recognised', () => {
		const now = 1_800_000_000_000;
		expect(passStillRuns(now + 1000, now)).toBe(true);
		expect(passStillRuns(now - 1000, now)).toBe(false);
		expect(passStillRuns(null, now)).toBe(false);
		expect(passStillRuns(undefined, now)).toBe(false);
	});
});
