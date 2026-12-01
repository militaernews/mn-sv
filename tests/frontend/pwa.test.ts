import { describe, expect, test } from 'bun:test';
import manifest from '../../frontend/static/manifest.json';

describe('PWA manifest', () => {
	test('is standalone with installable icons', () => {
		expect(manifest.display).toBe('standalone');
		expect(manifest.start_url).toBe('/');
		expect(manifest.icons.some((icon) => icon.sizes === '192x192')).toBe(true);
		expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
	});
});
