/** The rules behind the admin overview and the status page. */
import { describe, expect, test } from 'bun:test';
import { attention, type AttentionInput } from '../../frontend/src/lib/admin/attention.js';
import { errorClass, groupErrors, type LoggedError } from '../../frontend/src/lib/admin/errors.js';
import { failureCause } from '../../frontend/src/lib/admin/failure.js';
import {
	axisTop,
	change,
	cutAt,
	EVENT_CAP,
	kindRows,
	meanOfWholeDays,
	perDay,
	periodBefore,
	shareText
} from '../../frontend/src/lib/admin/usage.js';
import { median, remember, stateChanges } from '../../frontend/src/lib/admin/visit.js';

const NOW = Date.UTC(2026, 11, 20, 12);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Loaded<K extends keyof AttentionInput> = Extract<AttentionInput[K], { ok: true }>;
type Account = Loaded<'collectors'>['data']['accounts'][number];
type Gift = Loaded<'gifts'>['data'][number];

const account: Account = {
	name: 'Kestrel',
	healthy: true,
	slotsUsed: 100,
	slotLimit: 500,
	reportedAt: NOW - 60_000,
	lastError: null,
	notJoined: 0
};
const gift: Gift = {
	code: 'DEMO',
	kind: 'pro',
	days: 30,
	maxUses: 50,
	uses: 10,
	validFrom: null,
	validUntil: null
};
const calm: AttentionInput = {
	now: NOW,
	config: { configured: true, tokenConfigured: true },
	services: { ok: true, data: [{ name: 'data', ok: true, status: 200 }] },
	server: {
		ok: true,
		data: { cpuPercent: 20, memoryPercent: 50, memoryFree: 1e9, diskPercent: 60, diskFree: 1e9 }
	},
	collectors: { ok: true, data: { accounts: [account], unassigned: 0, lastRun: null } },
	invites: { ok: true, data: [] },
	gifts: { ok: true, data: [gift] },
	errors: []
};
const kinds = (input: Partial<AttentionInput>) =>
	attention({ ...calm, ...input }).map(({ severity, kind }) => `${severity} ${kind}`);
const accounts = (...list: Partial<Account>[]): Loaded<'collectors'> => ({
	ok: true,
	data: {
		accounts: list.map((item) => ({ ...account, ...item })),
		unassigned: 0,
		lastRun: null
	}
});

describe('what needs attention', () => {
	test('nothing when everything is fine', () => {
		expect(attention(calm)).toEqual([]);
	});

	test('a part that could not be read is never "fine"', () => {
		const failed = { ok: false, error: 'GET /x: HTTP 500' } as const;
		expect(kinds({ services: failed, gifts: failed })).toEqual(['warn unread', 'warn unread']);
	});

	test('missing configuration is said once, not for every part', () => {
		const failed = { ok: false, error: 'API_BASE_URL is not configured' } as const;
		const input = {
			services: failed,
			server: failed,
			collectors: failed,
			invites: failed,
			gifts: failed
		};
		expect(kinds({ ...input, config: { configured: false, tokenConfigured: false } })).toEqual([
			'bad config'
		]);
	});

	test('the most severe come first', () => {
		expect(
			kinds({
				services: { ok: true, data: [{ name: 'viz', ok: false, status: 502 }] },
				server: {
					ok: true,
					data: { cpuPercent: 10, memoryPercent: 95, memoryFree: 1, diskPercent: 80, diskFree: 1 }
				},
				gifts: { ok: true, data: [{ ...gift, validUntil: NOW + DAY }] },
				errors: [NOW - HOUR, NOW - 2 * DAY]
			})
		).toEqual(['bad service', 'bad load', 'warn load', 'warn errors', 'info giftEnds']);
	});

	test('a collector that stopped is worse than one that never started', () => {
		expect(kinds({ collectors: accounts({ healthy: false }) })).toEqual(['bad silent']);
		expect(kinds({ collectors: accounts({ healthy: false, reportedAt: null }) })).toEqual([
			'warn silent'
		]);
	});

	test('counts the slots that are left', () => {
		const [found] = attention({
			...calm,
			collectors: accounts({ slotsUsed: 485 }, { slotsUsed: 430 }, { slotsUsed: null })
		});
		expect(found).toMatchObject({ kind: 'slots', severity: 'bad', left: 15, limit: 500 });
		expect(kinds({ collectors: accounts({ slotsUsed: 430 }) })).toEqual(['warn slots']);
	});

	test('a crawl counts only when a real part of it failed', () => {
		const run = (failed: number): Loaded<'collectors'> => ({
			ok: true,
			data: { accounts: [], unassigned: 0, lastRun: { failed, done: 100 - failed, at: NOW } }
		});
		expect(kinds({ collectors: run(3) })).toEqual([]);
		expect(kinds({ collectors: run(12) })).toEqual(['warn crawl']);
	});

	test('codes that end or run out, but not those made for one person', () => {
		const gifts = (...list: Partial<Gift>[]): Loaded<'gifts'> => ({
			ok: true,
			data: list.map((item) => ({ ...gift, ...item }))
		});
		expect(kinds({ gifts: gifts({ uses: 46 }) })).toEqual(['info giftRunsOut']);
		expect(kinds({ gifts: gifts({ maxUses: 1, uses: 0 }) })).toEqual([]);
		// Already over: nothing left to decide.
		expect(kinds({ gifts: gifts({ validUntil: NOW - 1 }, { uses: 50 }) })).toEqual([]);
	});

	test('open invites in their last two days', () => {
		const invites = [
			{ name: '@soon', expiresAt: NOW + DAY },
			{ name: '@later', expiresAt: NOW + 5 * DAY }
		];
		expect(kinds({ invites: { ok: true, data: invites } })).toEqual(['info inviteEnds']);
	});
});

describe('why a part could not be read', () => {
	test.each([
		['API_BASE_URL is not configured', 'address'],
		['GET /health: HTTP 401', 'refused'],
		['GET /admin/collectors: HTTP 404', 'missing'],
		['GET /telemetry: HTTP 429', 'busy'],
		['GET /health: HTTP 503', 'broken'],
		['GET /health: no answer', 'silent'],
		['Timed out', 'silent'],
		['Something else', 'unknown']
	])('%s', (reason, cause) => expect(failureCause(reason)).toBe(cause as never));
});

describe('comparing periods', () => {
	const days = (counts: number[]) =>
		counts.map((count, index) => ({
			date: `2026-12-${String(index + 1).padStart(2, '0')}`,
			count,
			users: 2
		}));
	const now = { total: 30, series: days([10, 20]), byKind: [['login', 6]] as [string, number][] };
	const both = {
		total: 45,
		series: days([5, 10, 10, 20]),
		byKind: [
			['login', 8],
			['gift_redeem', 1]
		] as [string, number][]
	};

	test('subtracts the current period from the longer one', () => {
		expect(periodBefore(now, both, 2)).toEqual({
			events: 15,
			usersPerDay: 2,
			byKind: { login: 2, gift_redeem: 1 }
		});
	});

	test('does not compare when the backend cut the longer period off', () => {
		expect(periodBefore(now, { ...both, total: 5000 }, 2)).toBeNull();
		expect(periodBefore(now, now, 2)).toBeNull();
	});

	test('changes in percent', () => {
		expect(change(15, 10)).toBe(50);
		expect(change(5, 10)).toBe(-50);
		expect(change(5, 0)).toBeNull();
		expect(change(5, null)).toBeNull();
	});

	test('the average leaves out the running day', () => {
		expect(meanOfWholeDays(days([10, 20, 1]), '2026-12-03')).toBe(15);
		expect(meanOfWholeDays(days([4]), '2026-12-01')).toBeNull();
	});

	test('an axis ends at a round number', () => {
		expect([0, 1, 7, 52, 140, 2300].map(axisTop)).toEqual([1, 1, 8, 60, 150, 2500]);
	});
});

describe('server errors', () => {
	const error = (over: Partial<LoggedError>): LoggedError => ({
		at: NOW,
		requestId: 'a',
		context: 'Data API',
		errorType: 'BackendError',
		message: 'GET /user/17: 500',
		status: 500,
		...over
	});

	test('equal ones are one entry, whatever number is in the message', () => {
		const groups = groupErrors([
			error({}),
			error({ at: NOW - HOUR, requestId: 'b', message: 'GET /user/99: 500' }),
			error({ at: NOW - DAY, requestId: 'c', status: 404 })
		]);
		expect(groups.map(({ count, firstAt }) => [count, NOW - firstAt])).toEqual([
			[2, HOUR],
			[1, DAY]
		]);
		expect(groups[0].times.map(({ requestId }) => requestId)).toEqual(['a', 'b']);
	});

	test('knows who is to blame', () => {
		expect([500, 404, undefined].map((status) => errorClass({ status }))).toEqual([
			'server',
			'request',
			'silent'
		]);
	});
});

describe('the checks of a visit', () => {
	test('remembers each check once and only the latest ones', () => {
		let history = remember({}, 1, { data: 10, viz: null });
		history = remember(history, 1, { data: 99 });
		expect(history).toEqual({ data: [{ at: 1, value: 10 }], viz: [{ at: 1, value: null }] });
		for (let at = 2; at < 200; at++) history = remember(history, at, { data: at });
		expect(history.data).toHaveLength(120);
		expect(history.data.at(-1)).toEqual({ at: 199, value: 199 });
	});

	test('one slow answer does not move the usual time', () => {
		const samples = [8, 9, 3000, null, 10].map((value, at) => ({ at, value }));
		expect(median(samples)).toBe(9.5);
		expect(median([{ at: 1, value: null }])).toBeNull();
	});

	test('reports only services whose state changed', () => {
		const before = [
			{ name: 'data', ok: true },
			{ name: 'viz', ok: false }
		];
		const after = [
			{ name: 'data', ok: false },
			{ name: 'viz', ok: false },
			{ name: 'mcp', ok: false }
		];
		// A service that was not there before is not news.
		expect(stateChanges(before, after, 5)).toEqual([{ at: 5, name: 'data', ok: false }]);
	});
});

describe('the usage of a period', () => {
	const day = (date: string, count: number, users = 0) => ({ date, count, users });

	test('figures that reached the limit say how far back they go', () => {
		const series = [day('2026-12-01', 0), day('2026-12-02', 40), day('2026-12-03', 90)];
		expect(cutAt({ total: 130, series })).toBeNull();
		expect(cutAt({ total: EVENT_CAP, series })).toBe('2026-12-02');
	});

	test('kinds are compared with the period before, and one that stopped stays visible', () => {
		const rows = kindRows({
			byKind: [
				['login', 12],
				['app_open', 30],
				['gift_redeem', 2]
			],
			mcp: { calls: 0, exports: 0 },
			before: { events: 40, usersPerDay: 3, byKind: { app_open: 20, login: 15, pass_purchase: 4 } }
		});
		expect(rows).toEqual([
			{ kind: 'app_open', count: 30, change: 50, fresh: false },
			{ kind: 'login', count: 12, change: -20, fresh: false },
			{ kind: 'gift_redeem', count: 2, change: null, fresh: true },
			{ kind: 'pass_purchase', count: 0, change: -100, fresh: false }
		]);
	});

	test('without a fair comparison nothing is called new', () => {
		const rows = kindRows({
			byKind: [['login', 3]],
			mcp: { calls: 0, exports: 0 },
			before: null
		});
		expect(rows).toEqual([{ kind: 'login', count: 3, change: null, fresh: false }]);
	});

	test('the counters of the MCP server count where they know more', () => {
		const rows = kindRows({
			byKind: [['mcp_call', 5]],
			mcp: { calls: 9, exports: 2 },
			before: { events: 4, usersPerDay: 1, byKind: { mcp_call: 4 } }
		});
		expect(rows).toEqual([
			{ kind: 'mcp_call', count: 9, change: null, fresh: false },
			{ kind: 'mcp_export', count: 2, change: null, fresh: false }
		]);
	});

	test('users per day and shares', () => {
		expect(perDay([day('a', 9, 2), day('b', 1, 5)])).toBe(3.5);
		expect(perDay([])).toBe(0);
		expect(shareText(1, 4, 'en')).toBe('25%');
		expect(shareText(1, 1000, 'en')).toBe('<1%');
		expect(shareText(0, 0, 'en')).toBe('0%');
	});
});
