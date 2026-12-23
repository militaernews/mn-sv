import { describe, expect, test } from 'bun:test';
import {
	byDay,
	dayOf,
	eventDetail,
	foldRepeats,
	tally,
	withRoleChanges
} from '#lib/admin/history.js';
import { eventTarget, placeOf, targetName } from '#lib/admin/labels.js';
import { benefits, passLine, type Gift, type Pass } from '#lib/admin/passes.js';
import { grantFields } from '#lib/admin/roles.js';

const day = 86_400_000;
const now = Date.UTC(2026, 11, 1, 12);

const pass = (
	source: Pass['source'],
	plan: string,
	from: number,
	days: number,
	ref = ''
): Pass => ({
	at: from,
	source,
	plan,
	days,
	ref,
	from,
	until: from + days * day
});
const gift = (code: string, redeemedAt: number, more: Partial<Gift> = {}): Gift => ({
	code,
	kind: 'pro',
	days: 30,
	redeemedAt,
	until: redeemedAt + 30 * day,
	status: 'ended',
	...more
});

describe('passes and gift codes of one person', () => {
	test('come in one list, the newest first', () => {
		const rows = benefits(
			[
				pass('purchase', 'max', now - 5 * day, 30),
				pass('reward', 'pro', now - 20 * day, 7),
				pass('gift', 'pro', now - 40 * day, 30, 'SUMMER')
			],
			[gift('SUMMER', now - 40 * day)],
			{ plan: 'max', until: now + 25 * day, source: 'purchase' },
			now
		);
		expect(rows.map(({ source, status }) => `${source} ${status}`)).toEqual([
			'purchase active',
			'reward ended',
			'gift ended'
		]);
		// A gift stands in both lists of the backend and is shown once, with its code.
		expect(rows[2]).toMatchObject({ code: 'SUMMER', key: 'gift-SUMMER' });
	});

	test('only the latest purchase can still count', () => {
		const rows = benefits(
			[pass('purchase', 'max', now - 2 * day, 30), pass('purchase', 'pro', now - 10 * day, 30)],
			[],
			{ plan: 'max', until: now + 28 * day, source: 'purchase' },
			now
		);
		expect(rows.map(({ kind, status }) => [kind, status])).toEqual([
			['max', 'active'],
			['pro', 'merged']
		]);
	});

	test('a pass whose origin is unknown comes first, with its end only', () => {
		const rows = benefits([], [], { plan: 'pro', until: now + day, source: 'stored' }, now);
		expect(rows).toEqual([
			{
				key: 'stored',
				source: 'stored',
				code: null,
				kind: 'pro',
				days: null,
				at: null,
				until: now + day,
				status: 'active'
			}
		]);
	});
});

describe('line of passes', () => {
	test('nothing to draw without a pass', () => {
		expect(passLine([], null, now)).toBeNull();
	});

	test('a later pass takes over from the one before', () => {
		const line = passLine(
			[pass('purchase', 'max', now - 10 * day, 30), pass('gift', 'pro', now - 30 * day, 30)],
			null,
			now
		)!;
		expect(line.spans.map(({ plan, from, until }) => [plan, from, until])).toEqual([
			['pro', now - 30 * day, now - 10 * day],
			['max', now - 10 * day, now + 20 * day]
		]);
		expect(line.spans[1].left).toBeCloseTo(0.4);
		expect(line.spans[0].width + line.spans[1].width).toBeCloseTo(1);
		expect(line.now).toBeCloseTo(0.6);
	});

	test('a time without a pass stays empty and the line reaches today', () => {
		const line = passLine([pass('reward', 'pro', now - 20 * day, 7)], null, now)!;
		expect(line.end).toBe(now);
		expect(line.now).toBe(1);
		expect(line.spans[0].width).toBeCloseTo(7 / 20);
	});

	test('of a stored pass only the rest is drawn', () => {
		const line = passLine([], { plan: 'max', until: now + 9 * day, source: 'stored' }, now)!;
		expect(line).toMatchObject({ start: now, end: now + 9 * day, now: 0 });
		expect(line.spans).toHaveLength(1);
	});
});

describe('history of one person', () => {
	const event = (at: number, role = 'free', kind = 'app_open') => ({
		at,
		role,
		kind,
		target: '/viz',
		detail: {}
	});

	test('marks the event at which the role was another one', () => {
		const events = withRoleChanges([
			event(now, 'editor'),
			event(now - day, 'editor'),
			event(now - 2 * day, 'free')
		]);
		expect(events.map(({ newRole }) => newRole)).toEqual([null, 'editor', null]);
	});

	test('groups by day and keeps the order', () => {
		const late = Date.UTC(2026, 10, 30, 23, 59);
		expect(dayOf(late, true)).toBe('2026-11-30');
		const days = byDay([event(now), event(now - 60_000), event(late)], true);
		expect(days.map(({ day: name, events }) => [name, events.length])).toEqual([
			['2026-12-01', 2],
			['2026-11-30', 1]
		]);
	});

	test('counts values, the most frequent first', () => {
		expect(tally(['b', 'a', 'b', 'c', 'a', 'b'])).toEqual([
			{ value: 'b', count: 3 },
			{ value: 'a', count: 2 },
			{ value: 'c', count: 1 }
		]);
	});

	test('leaves the identity of a sign-in and empty details out', () => {
		expect(eventDetail({ kind: 'login', detail: { subject: 'tg:1', name: 'A' } })).toBe('');
		expect(
			eventDetail({
				kind: 'mcp_call',
				detail: { tool: 'search', ms: 0, error: null, note: '', args: { q: 1 } }
			})
		).toBe('tool: search · ms: 0');
	});
});

describe('what an event is about', () => {
	const about = (kind: string, target: string) => eventTarget({ kind, target });

	test('names the sign-in, the plan and the page', () => {
		expect(about('login', 'google')).toEqual({ text: 'Google' });
		expect(about('login', 'webapp')).toEqual({ text: 'Telegram Web App' });
		expect(about('pass_purchase', 'max').text).toBe('Max');
		// The recorded target of a redeemed code is what it gave, never the code.
		expect(about('gift_redeem', 'pro')).toEqual({ text: 'Pro' });
		expect(about('app_open', '/viz').text).not.toContain('/');
		expect(about('app_open', '/unknown')).toEqual({ text: '/unknown' });
	});

	test('links a created code and the person whose usage was reset', () => {
		expect(about('gift_create', 'A B')).toEqual({ text: 'A B', href: '/admin/gifts/A%20B' });
		expect(about('usage_reset', '42')).toEqual({ text: '#42', href: '/admin/users/42' });
		expect(about('usage_reset', 'x')).toEqual({ text: 'x' });
	});
});

describe('role form', () => {
	test('takes an address or a Telegram ID, nothing else', () => {
		expect(grantFields('email:ann@example.org')).toEqual({
			provider: 'google',
			value: 'ann@example.org'
		});
		expect(grantFields('tg:42')).toEqual({ provider: 'telegram', value: '42' });
		expect(grantFields('google:990000')).toBeNull();
		expect(grantFields('tg:')).toBeNull();
	});
});

describe('a list with the events of many people', () => {
	const event = (minute: number, change: Record<string, unknown> = {}) => ({
		at: Date.UTC(2026, 11, 23, 5, minute),
		uid: 7,
		role: 'pro',
		kind: 'app_open',
		target: '/viz',
		detail: {},
		...change
	});

	test('the same event several times in a row takes one line', () => {
		const rows = foldRepeats([
			event(9),
			event(8),
			event(5),
			event(4, { target: '/geo' }),
			event(3)
		]);
		expect(rows.map(({ target, times }) => [target, times])).toEqual([
			['/viz', 3],
			['/geo', 1],
			['/viz', 1]
		]);
		// The line stands at the last time and knows the first one.
		expect(rows[0]).toMatchObject({ at: event(9).at, since: event(5).at });
	});

	test('another person, role or detail is another event', () => {
		expect(
			foldRepeats([
				event(9),
				event(8, { uid: 8 }),
				event(7, { uid: 8, role: 'max' }),
				event(6, { uid: 8, role: 'max', detail: { days: 3 } })
			])
		).toHaveLength(4);
	});

	test('a page has its name, one below it both, and only the page can be opened', () => {
		expect(placeOf('/newsmix')).toEqual({ text: 'Newsmix', href: '/newsmix' });
		expect(targetName('/newsmix/channel/42')).toBe('Newsmix · channel/42');
		expect(placeOf('/newsmix/channel/42').href).toBeUndefined();
		expect(targetName('/nowhere/at/all')).toBe('/nowhere/at/all');
		expect(targetName('SUMMER-1')).toBe('SUMMER-1');
		expect(placeOf('telegram').text).toContain('Telegram');
		expect(placeOf('pro')).toEqual({ text: 'Pro' });
	});
});
