import { describe, expect, test } from 'bun:test';
import {
	fillDays,
	formatSeconds,
	missingSample,
	runSeconds,
	slotPercent,
	slotTone,
	sourceFilters,
	sourcesHref,
	sparkline
} from '#lib/admin/collectors.js';
import { MAX_ASSIGN, parseAssign, parseMove } from '#lib/server/admin/forms.js';

const form = (entries: [string, string][]) => {
	const data = new FormData();
	for (const [key, value] of entries) data.append(key, value);
	return data;
};

describe('collector source filters', () => {
	test('keep valid values and drop the rest', () => {
		expect(
			sourceFilters(new URLSearchParams('q=%20intel%20&account=24020245&active=1&page=3'))
		).toEqual({ q: 'intel', account: '24020245', active: '1', page: 3 });
		expect(sourceFilters(new URLSearchParams('account=none&active=0'))).toMatchObject({
			account: 'none',
			active: '0',
			page: 0
		});
		expect(sourceFilters(new URLSearchParams('account=drop;table&active=yes&page=-1'))).toEqual({
			q: '',
			account: '',
			active: '',
			page: 0
		});
		expect(sourceFilters(new URLSearchParams('page=1.5')).page).toBe(0);
	});

	test('page links keep the filters and land on the table', () => {
		const filters = { q: 'a b', account: 'none', active: '', page: 0 };
		expect(sourcesHref(filters, 2)).toBe('/admin/collectors?q=a+b&account=none&page=2#sources');
		expect(sourcesHref({ q: '', account: '', active: '', page: 4 }, 0)).toBe(
			'/admin/collectors#sources'
		);
	});
});

describe('collector cards', () => {
	test('slot meters warn near the join limit', () => {
		expect(slotPercent(250, 500)).toBe(50);
		expect(slotPercent(600, 500)).toBe(100);
		expect(slotPercent(null, 500)).toBeNull();
		expect(slotPercent(10, 0)).toBeNull();
		expect(slotTone(50)).toBe('ok');
		expect(slotTone(85)).toBe('warn');
		expect(slotTone(95)).toBe('bad');
		expect(slotTone(null)).toBeUndefined();
	});

	test('posts per day cover every day, with gaps as zero', () => {
		const days = fillDays(
			[
				{ day: '2026-11-30', posts: 7 },
				{ day: '2026-12-01', posts: 3 },
				{ day: '2026-10-01', posts: 99 }
			],
			'2026-12-01',
			3
		);
		expect(days).toEqual([
			{ day: '2026-11-29', posts: 0 },
			{ day: '2026-11-30', posts: 7 },
			{ day: '2026-12-01', posts: 3 }
		]);
		expect(fillDays([], 'not a day')).toEqual([]);
		expect(fillDays([], '2026-12-01')).toHaveLength(30);
	});

	test('sparklines span the box and scale to the busiest day', () => {
		expect(sparkline([0, 10], 100, 22)).toBe('0,21 100,1');
		expect(sparkline([0, 0, 0], 120, 28)).toBe('0,27 60,27 120,27');
		expect(sparkline([])).toBe('');
	});

	test('the missing sample becomes a list of names', () => {
		expect(missingSample(' a, @b ,,c ')).toEqual(['a', '@b', 'c']);
		expect(missingSample(null)).toEqual([]);
	});

	test('run durations', () => {
		expect(runSeconds({ startedAt: 100, finishedAt: 160 })).toBe(60);
		expect(runSeconds({ startedAt: 100, finishedAt: null })).toBeNull();
		expect(formatSeconds(9)).toBe('9 s');
		expect(formatSeconds(252)).toBe('4 min 12 s');
		expect(formatSeconds(3900)).toBe('1 h 05 min');
	});
});

describe('moving sources', () => {
	test('a bulk move needs sources and an account', () => {
		expect(
			parseAssign(
				form([
					['channel', '-1001234'],
					['channel', '-1001234'],
					['channel', '-1005678'],
					['apiId', '24020245']
				])
			)
		).toEqual({ ok: true, value: { channelIds: [-1001234, -1005678], apiId: 24020245 } });
		expect(parseAssign(form([['apiId', '1']]))).toEqual({
			ok: false,
			message: 'adminCollectorsNoneSelected'
		});
		expect(parseAssign(form([['channel', '-1001']]))).toEqual({
			ok: false,
			message: 'adminCollectorsInvalidAccount'
		});
		expect(
			parseAssign(
				form([
					['channel', '1; drop'],
					['apiId', '1']
				])
			)
		).toEqual({ ok: false, message: 'adminCollectorsInvalidSource' });
		expect(
			parseAssign(
				form([
					['channel', '-1001'],
					['apiId', '-5']
				])
			)
		).toMatchObject({ ok: false });
	});

	test('a bulk move is capped', () => {
		const entries: [string, string][] = Array.from({ length: MAX_ASSIGN + 1 }, (_, index) => [
			'channel',
			String(-1000 - index)
		]);
		entries.push(['apiId', '1']);
		expect(parseAssign(form(entries))).toEqual({ ok: false, message: 'adminCollectorsTooMany' });
	});

	test('a row move reads the select next to its button', () => {
		expect(
			parseMove(
				form([
					['to--1001', '7'],
					['to--1002', '8'],
					['move', '-1002']
				])
			)
		).toEqual({ ok: true, value: { channelIds: [-1002], apiId: 8 } });
		expect(parseMove(form([['move', '-1002']]))).toEqual({
			ok: false,
			message: 'adminCollectorsInvalidAccount'
		});
		expect(parseMove(form([['move', 'x']]))).toEqual({
			ok: false,
			message: 'adminCollectorsInvalidSource'
		});
	});
});
