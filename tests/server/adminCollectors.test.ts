import { describe, expect, test } from 'bun:test';
import {
	accountNotes,
	bestTarget,
	between,
	byNeed,
	byRoom,
	errorName,
	failedShare,
	fillDays,
	formatSeconds,
	freeSlots,
	missingSample,
	movePlan,
	postPace,
	quietSince,
	room,
	runIsLate,
	runSeconds,
	slotPercent,
	slotTone,
	sourceFilters,
	sourcesHref,
	waitSeconds,
	wayBack,
	type AccountFacts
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

	test('the missing sample becomes a list of names', () => {
		expect(missingSample(' a, @b ,,c , a')).toEqual(['a', '@b', 'c']);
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

const TODAY = '2026-12-10';

/** An account that reports and has nothing to complain about. */
const account = (
	part: Partial<Omit<AccountFacts, 'status'>> = {},
	status: Partial<NonNullable<AccountFacts['status']>> | null = {}
): AccountFacts => ({
	apiId: 1,
	name: 'One',
	assigned: 20,
	slotsUsed: 100,
	healthy: true,
	daily: [
		{ day: '2026-12-09', posts: 50 },
		{ day: TODAY, posts: 5 }
	],
	...part,
	status: status && {
		slotLimit: 500,
		sourcesMissing: 0,
		missingSample: null,
		lastError: null,
		updatedAt: 1000,
		...status
	}
});

describe('what an account needs', () => {
	test('a healthy account has no notes', () => {
		expect(accountNotes(account(), TODAY)).toEqual([]);
	});

	test('one that stopped says whether posts still came today, and for how long there were none', () => {
		expect(accountNotes(account({ healthy: false }), TODAY)).toEqual([
			{ kind: 'silent', tone: 'bad', postsToday: true, sources: 20 }
		]);
		const stopped = account({ healthy: false, daily: [{ day: '2026-12-07', posts: 9 }] });
		expect(accountNotes(stopped, TODAY)).toEqual([
			{ kind: 'silent', tone: 'bad', postsToday: false, sources: 20 },
			{ kind: 'quiet', tone: 'bad', since: '2026-12-07' }
		]);
	});

	test('one that never reported is only a problem when it has sources', () => {
		const never = { healthy: false, slotsUsed: null, daily: [] };
		expect(accountNotes(account(never, null), TODAY)).toEqual([
			{ kind: 'never', tone: 'warn', sources: 20 }
		]);
		expect(accountNotes(account({ ...never, assigned: 0 }, null), TODAY)).toEqual([
			{ kind: 'never', tone: undefined, sources: 0 }
		]);
	});

	test('full slots, sources that are not joined and errors are named', () => {
		const busy = account(
			{ slotsUsed: 485 },
			{
				sourcesMissing: 12,
				missingSample: '@a_one, B two',
				lastError: 'flood wait 1240s while joining'
			}
		);
		expect(accountNotes(busy, TODAY)).toEqual([
			{ kind: 'full', tone: 'bad' },
			{ kind: 'missing', tone: 'warn', count: 12, names: ['@a_one', 'B two'] },
			{ kind: 'wait', tone: 'warn', seconds: 1240, text: 'flood wait 1240s while joining' }
		]);
		const text = 'join @quarry_desk: username now points to another channel';
		expect(accountNotes(account({}, { lastError: text }), TODAY)).toEqual([
			{ kind: 'error', tone: 'warn', text, name: 'quarry_desk' }
		]);
	});

	test('waits are read from both ways of writing them', () => {
		expect(waitSeconds('FloodWait 30')).toBe(30);
		expect(waitSeconds('rpc error 420: FLOOD_WAIT caused by join (value: 77)')).toBe(77);
		expect(waitSeconds('FLOOD_WAIT_77 caused by join')).toBe(77);
		expect(waitSeconds('join @flood: not found')).toBeNull();
		expect(waitSeconds(null)).toBeNull();
		expect(errorName('timeout')).toBeNull();
	});

	test('a quiet day counts once it is over', () => {
		expect(quietSince([{ day: '2026-12-09', posts: 3 }], TODAY)).toBeNull();
		expect(quietSince([{ day: '2026-12-08', posts: 3 }], TODAY)).toBe('2026-12-08');
		expect(quietSince([{ day: '2026-12-08', posts: 0 }], TODAY)).toBeNull();
		expect(quietSince([], TODAY)).toBeNull();
	});

	test('problems come first, accounts that are not in use last', () => {
		const names = byNeed(
			[
				account({ name: 'fine' }),
				account({ name: 'unused', assigned: 0, slotsUsed: null, healthy: false }, null),
				account({ name: 'error' }, { lastError: 'timeout' }),
				account({ name: 'silent', healthy: false }),
				account({ name: 'also fine' })
			],
			TODAY
		).map(({ name }) => name);
		expect(names).toEqual(['silent', 'error', 'fine', 'also fine', 'unused']);
	});

	test('the pace compares two whole weeks', () => {
		const daily = Array.from({ length: 15 }, (_, index) => ({
			day: new Date(Date.parse('2026-11-26') + index * 86_400_000).toISOString().slice(0, 10),
			posts: index < 7 ? 10 : index < 14 ? 15 : 999
		}));
		expect(postPace([{ daily }, { daily }], TODAY)).toEqual({ perDay: 30, change: 50 });
		expect(postPace([], TODAY).perDay).toBe(0);
	});
});

describe('room for more sources', () => {
	const roomy = account({ apiId: 2, name: 'Two', slotsUsed: 300 }, { slotLimit: 1000 });
	const silent = account({ apiId: 3, name: 'Three', slotsUsed: 0, healthy: false });
	const full = account({ apiId: 4, name: 'Four', slotsUsed: 495 });
	const never = account({ apiId: 5, slotsUsed: null, healthy: false }, null);

	test('the last slots are kept free', () => {
		expect(freeSlots(full)).toBe(5);
		expect(room(full)).toBe(0);
		expect(room(roomy)).toBe(690);
		expect(room(never)).toBeNull();
	});

	test('the best account reports, has room and is another one', () => {
		const all = [full, never, silent, account(), roomy];
		expect(byRoom(all).map(({ apiId }) => apiId)).toEqual([2, 1, 4, 3, 5]);
		expect(bestTarget(all)?.apiId).toBe(2);
		expect(bestTarget(all, 2)?.apiId).toBe(1);
		expect(bestTarget([full, silent, never])).toBeUndefined();
	});

	const source = (
		channelId: number,
		apiId: number | null = 1,
		username: string | null = 'name',
		active = true
	) => ({ channelId, apiId, username, active });

	test('a move says how the slots change, how long it takes and what needs a hand', () => {
		const picked = [
			source(-1),
			source(-2),
			source(-3, null),
			source(-4, 1, null),
			source(-5, 1, 'off', false),
			source(-6, 2)
		];
		expect(movePlan(picked, roomy)).toEqual({
			moving: 5,
			byHand: 1,
			tooMany: 0,
			slots: { before: 300, after: 303, limit: 1000 },
			minutes: 15
		});
	});

	test('a move into a full account names those without room', () => {
		const many = Array.from({ length: 12 }, (_, index) => source(-1 - index));
		const nearly = account({ apiId: 9, slotsUsed: 483 });
		expect(movePlan(many, nearly)).toMatchObject({
			tooMany: 5,
			slots: { before: 483, after: 490, limit: 500 },
			minutes: 30
		});
		expect(movePlan(many, never)).toMatchObject({ tooMany: 0, slots: null, minutes: 45 });
	});

	test('the way back groups by the old account, and there is none to "no account"', () => {
		expect(wayBack([source(-1), source(-2, 7), source(-3), source(-4, 2)], 2)).toEqual([
			{ apiId: 1, channelIds: [-1, -3] },
			{ apiId: 7, channelIds: [-2] }
		]);
		expect(wayBack([source(-1), source(-2, null)], 2)).toBeNull();
	});

	test('a click with Shift takes the rows between', () => {
		expect(between([5, 6, 7, 8], 8, 6)).toEqual([6, 7, 8]);
		expect(between([5, 6, 7, 8], 5, 5)).toEqual([5]);
		expect(between([5, 6], 99, 6)).toEqual([6]);
	});
});

describe('crawl runs', () => {
	const run = { startedAt: 1000, finishedAt: 1600, done: 90, failed: 10 };
	test('failures as a share, and a missed day', () => {
		expect(failedShare(run)).toBe(0.1);
		expect(failedShare({ ...run, failed: null })).toBeNull();
		expect(failedShare({ ...run, done: 0, failed: 0 })).toBeNull();
		expect(runIsLate(run, 1000 + 25 * 3600)).toBe(false);
		expect(runIsLate(run, 1000 + 27 * 3600)).toBe(true);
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
