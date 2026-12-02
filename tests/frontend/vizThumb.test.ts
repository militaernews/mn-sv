import { describe, expect, test } from 'bun:test';
import { proxyThumbs, proxyThumbUrl } from '#lib/viz/SearchHit.js';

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

	test('drops repeated results so the keyed result grid cannot crash', () => {
		const hit = (thumb_url: string, score: number) => ({
			thumb_url,
			score,
			origin: null,
			backup: null
		});
		const hits = proxyThumbs([
			hit('https://backend.internal/thumbs/a.webp', 1),
			hit('/viz/api/thumbs/a.webp', 0.9),
			hit('https://backend.internal/thumbs/b.webp', 0.8)
		]);
		expect(hits.map((h) => [h.thumb_url, h.score])).toEqual([
			['/viz/api/thumbs/a.webp', 1],
			['/viz/api/thumbs/b.webp', 0.8]
		]);
	});
});
