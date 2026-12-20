import { describe, expect, test } from 'bun:test';
import { brief, briefText, level } from '#lib/intel/brief.js';

const LABELS = {
	stability: 'Stability',
	sources: 'Sources',
	active: 'active',
	posts: 'posts',
	latest: 'Latest'
};

describe('country brief score', () => {
	test('steady publishing scores high', () => {
		const result = brief({ sources: 10, active: 10, posts: 40, weeks: [10, 10, 10, 10] });
		expect(result.activity).toBe(1);
		expect(result.evenness).toBe(1);
		expect(result.trend).toBe(0.5);
		expect(result.score).toBe(90);
		expect(level(result.score)).toBe('steady');
	});

	test('silence scores low', () => {
		const result = brief({ sources: 10, active: 0, posts: 0, weeks: [0, 0, 0, 0] });
		expect(result.activity).toBe(0);
		expect(result.evenness).toBe(0);
		expect(result.score).toBe(10);
		expect(level(result.score)).toBe('thin');
	});

	test('a declining country scores below a rising one', () => {
		const falling = brief({ sources: 10, active: 5, posts: 100, weeks: [40, 30, 20, 10] });
		const rising = brief({ sources: 10, active: 5, posts: 100, weeks: [10, 20, 30, 40] });
		expect(falling.trend).toBeLessThan(0.5);
		expect(rising.trend).toBeGreaterThan(0.5);
		expect(falling.score).toBeLessThan(rising.score);
	});

	test('no sources at all is thin, not an error', () => {
		const result = brief({ sources: 0, active: 0, posts: 0, weeks: [] });
		expect(result.score).toBe(10);
		expect(level(0)).toBe('thin');
		expect(level(50)).toBe('mixed');
		expect(level(100)).toBe('steady');
	});

	test('ignores broken week values', () => {
		const result = brief({ sources: 4, active: 4, posts: 8, weeks: [2, Number.NaN, 2, -3, 4] });
		expect(result.score).toBeGreaterThan(0);
		expect(Number.isFinite(result.score)).toBe(true);
	});
});

describe('copied brief text', () => {
	test('sums up the country in two lines', () => {
		const text = briefText({
			name: 'Germany',
			score: 78,
			sources: 42,
			active: 12,
			posts: 1234,
			headlines: [],
			labels: LABELS
		});
		expect(text.split('\n')).toEqual([
			'Germany · Stability: 78/100',
			'Sources: 42 (active: 12) · posts: 1234'
		]);
	});

	test('lists at most five headlines', () => {
		const headlines = Array.from({ length: 8 }, (_, i) => ({
			channel: `C${i}`,
			text: `News ${i}`
		}));
		const text = briefText({
			name: 'Ukraine',
			score: 50,
			sources: 3,
			active: 2,
			posts: 9,
			headlines,
			labels: LABELS
		});
		const bullets = text.split('\n').filter((line) => line.startsWith('- '));
		expect(bullets).toHaveLength(5);
		expect(bullets[0]).toBe('- C0: News 0');
		expect(text).toContain('\n\nLatest:\n');
	});

	test('no headlines, no empty section', () => {
		const text = briefText({
			name: 'Nowhere',
			score: 10,
			sources: 0,
			active: 0,
			posts: 0,
			headlines: [],
			labels: LABELS
		});
		expect(text).not.toContain('Latest');
		expect(text.endsWith('posts: 0')).toBe(true);
	});
});
