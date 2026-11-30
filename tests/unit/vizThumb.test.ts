import { describe, expect, test } from 'bun:test';
import { proxyThumbUrl } from '../../frontend/src/lib/apps/viz/lib/SearchHit.js';

describe('viz thumbnails', () => {
	test('routes backend thumbnail URLs through the site', () => {
		expect(proxyThumbUrl('https://backend.internal:8443/thumbs/abc.webp')).toBe(
			'/viz/api/thumbs/abc.webp'
		);
	});

	test('leaves local URLs and empty values alone', () => {
		expect(proxyThumbUrl('/viz/api/thumbs/abc.webp')).toBe('/viz/api/thumbs/abc.webp');
		expect(proxyThumbUrl('')).toBe('');
	});
});
