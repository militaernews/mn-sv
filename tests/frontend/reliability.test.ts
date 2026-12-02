import { describe, expect, it } from 'bun:test';
import { inviteUrl } from '#lib/newsmix/reliability.js';

describe('inviteUrl', () => {
	it('keeps Telegram invite links only', () => {
		expect(inviteUrl('https://t.me/+AbCdEfGhIjK12345')).toBe('https://t.me/+AbCdEfGhIjK12345');
		expect(inviteUrl('https://t.me/joinchat/AbCdEfGhIjK12345')).toBe(
			'https://t.me/joinchat/AbCdEfGhIjK12345'
		);
		expect(inviteUrl('javascript:alert(1)')).toBeNull();
		expect(inviteUrl('https://evil.example/+AbCdEfGhIjK12345')).toBeNull();
		expect(inviteUrl(null)).toBeNull();
	});
});
