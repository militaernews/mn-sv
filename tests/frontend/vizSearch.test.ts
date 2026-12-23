/** What a result of the picture search means, and when results were posted. */
import { describe, expect, test } from 'bun:test';
import { agreeing, kindOf, oldest, ordered, postedAt, troubleOf } from '#lib/viz/search.js';
import type { SearchHit } from '#lib/viz/SearchHit.js';
import { joined, sameSpan, spanText, timeline, within } from '#lib/viz/timeline.js';

const hit = (name: string, posted?: string, score = 0.9): SearchHit => ({
	thumb_url: name,
	score,
	origin: posted
		? { channel_id: 1, channel_username: 'one', message_id: 1, posted_at: posted }
		: null,
	backup: null
});
const names = (hits: readonly SearchHit[]) => hits.map(({ thumb_url }) => thumb_url);

describe('a score', () => {
	test('of whole bits is the fingerprint, everything else a likeness', () => {
		expect(agreeing(1)).toBe(64);
		expect(agreeing(0.984375)).toBe(63);
		expect(agreeing(0.875)).toBe(56);
		expect(agreeing(0.75)).toBe(48);
		// 47 of 64 is more than even the wide search lets through.
		expect(agreeing(47 / 64)).toBeNull();
		expect(agreeing(0.93)).toBeNull();
	});

	test('names the kind of result', () => {
		expect(kindOf(1, 'picture')).toBe('same');
		expect(kindOf(0.91, 'picture')).toBe('alike');
		expect(kindOf(1, 'words')).toBe('text');
		// For words 63 of 64 bits mean nothing.
		expect(kindOf(0.984375, 'words')).toBe('alike');
	});
});

describe('results', () => {
	const list = [
		hit('a', '2024-05-02T10:00:00Z'),
		hit('b'),
		hit('c', '2023-01-01T00:00:00Z'),
		hit('d', '2025-08-09T12:00:00Z')
	];

	test('know the one that was posted first', () => {
		expect(oldest(list)?.thumb_url).toBe('c');
		expect(oldest([hit('x')])).toBeNull();
		expect(postedAt(hit('x'))).toBeNaN();
	});

	test('fall back to the backup post', () => {
		const only = { ...hit('e'), backup: hit('f', '2022-02-02T00:00:00Z').origin };
		expect(oldest([...list, only])).toBe(only);
	});

	test('are sorted by date with the undated ones last', () => {
		expect(names(ordered(list, 'match'))).toEqual(['a', 'b', 'c', 'd']);
		expect(names(ordered(list, 'oldest'))).toEqual(['c', 'a', 'd', 'b']);
		expect(names(ordered(list, 'newest'))).toEqual(['d', 'a', 'c', 'b']);
	});
});

test('an answer that is no list of results says what to do', () => {
	expect(troubleOf(429)).toBe('busy');
	expect(troubleOf(403)).toBe('pass');
	expect(troubleOf(415)).toBe('file');
	expect(troubleOf(502)).toBe('down');
});

describe('the timeline', () => {
	const at = (...days: string[]) => days.map((day) => Date.parse(`${day}T09:30:00Z`));

	test('takes the finest step that fits', () => {
		expect(timeline(at('2024-03-01', '2024-03-05'))?.step).toBe('day');
		expect(timeline(at('2023-02-10', '2025-01-20'))?.step).toBe('month');
		expect(timeline(at('2019-02-10', '2025-01-20'))?.step).toBe('quarter');
		expect(timeline(at('2009-02-10', '2025-01-20'))?.step).toBe('year');
	});

	test('has no gaps and holds every date', () => {
		const times = at('2023-11-30', '2024-02-29', '2024-12-31');
		const { spans } = timeline(times)!;
		expect(spans).toHaveLength(14);
		spans.slice(1).forEach((span, index) => expect(span.from).toBe(spans[index].to));
		for (const time of times) expect(spans.filter((span) => within(time, span))).toHaveLength(1);
	});

	test('needs a date', () => {
		expect(timeline([NaN])).toBeNull();
		expect(timeline([])).toBeNull();
		expect(timeline([NaN, ...at('2024-03-01')])?.spans).toHaveLength(1);
	});

	test('names one part and several', () => {
		const { spans, step } = timeline(at('2024-03-10', '2024-09-20'))!;
		expect(step).toBe('month');
		expect(spanText(spans[0], step, 'en')).toBe('Mar 2024');
		const some = joined(spans[3], spans[0]);
		expect(some).toEqual({ from: spans[0].from, to: spans[3].to });
		// The separator differs between language data versions.
		expect(spanText(some, step, 'en')).toMatch(/^Mar\s–\sJun 2024$/u);
		expect(sameSpan(some, { ...some })).toBe(true);
		expect(sameSpan(some, null)).toBe(false);
		expect(sameSpan(null, null)).toBe(true);
	});
});
