import { describe, expect, test } from 'bun:test';
import { grantHash } from '#lib/server/auth/identityGrants.js';
import {
	builtInRole,
	countingPass,
	giftHistory,
	grantFor,
	invitedUntil,
	knownPurchases,
	listPerson,
	passHistory,
	roleHolders,
	roleSources,
	routeUid,
	seenPlan,
	userIdentity,
	userLabel,
	userLimits
} from '#lib/server/admin/users.js';

const day = 86_400_000;
const now = new Date('2026-12-01T12:00:00Z').getTime();

describe('admin user identity', () => {
	test('reads email and Telegram subjects', () => {
		expect(
			userIdentity({ subject: 'email:Ann@Example.org', name: 'Ann', provider: 'google' })
		).toEqual({
			subject: 'email:ann@example.org',
			provider: 'google',
			email: 'ann@example.org',
			telegramId: null,
			name: 'Ann'
		});
		expect(userIdentity({ subject: 'tg:4242', name: 'bob' })).toMatchObject({
			provider: 'telegram',
			telegramId: 4242,
			email: null
		});
	});

	test('tolerates missing or odd login details', () => {
		expect(userIdentity(undefined)).toEqual({
			subject: null,
			provider: null,
			email: null,
			telegramId: null,
			name: null
		});
		expect(userIdentity({ subject: 'tg:abc', name: '  ' })).toMatchObject({
			telegramId: null,
			name: null
		});
	});

	test('labels prefer name, then email, then Telegram id, then uid', () => {
		expect(userLabel(1, userIdentity({ subject: 'email:a@b.de', name: 'A' }))).toBe('A');
		expect(userLabel(1, userIdentity({ subject: 'email:a@b.de' }))).toBe('a@b.de');
		expect(userLabel(1, userIdentity({ subject: 'tg:9' }))).toBe('tg:9');
		expect(userLabel(7, userIdentity({}))).toBe('#7');
	});

	test('route uids must be positive integers', () => {
		expect(routeUid('42')).toBe(42);
		expect(routeUid('0')).toBeNull();
		expect(routeUid('-1')).toBeNull();
		expect(routeUid('1e3')).toBeNull();
		expect(routeUid('9999999999999999')).toBeNull();
	});
});

describe('admin user passes', () => {
	test('stacks gifts and purchases and finds the active pass', () => {
		const history = passHistory(
			42,
			[
				{ code: 'OLD', kind: 'pro', days: 7, redeemedAt: now - 40 * day },
				{ code: 'RESET', kind: 'reset', days: 1, redeemedAt: now - 2 * day },
				{ code: 'MAX3', kind: 'max', days: 3, redeemedAt: now - day }
			],
			[
				{ payload: 'mn:pro:42', date: now - 2 * day },
				{ payload: 'mn:max:7', date: now - day },
				{ payload: 'junk', date: now }
			],
			now
		);
		expect(history.entries.map((entry) => entry.ref || entry.source)).toEqual([
			'MAX3',
			'purchase',
			'OLD'
		]);
		// The Max gift applies at once and adds its 3 days to the 28 left of the Pro purchase.
		const [max, pro, old] = history.entries;
		expect(max.from).toBe(now - day);
		expect(max.until).toBe(now + 31 * day);
		expect(pro.until).toBe(now + 28 * day);
		expect(old.until).toBe(now - 33 * day);
		expect(history.active).toEqual({
			plan: 'max',
			until: now + 31 * day,
			source: 'gift',
			ref: 'MAX3'
		});
	});

	test('a purchase runs from the moment of buying', () => {
		const history = passHistory(
			5,
			[{ code: 'G', kind: 'pro', days: 10, redeemedAt: now - day }],
			[{ payload: 'mn:max:5', date: now - 1000 }],
			now
		);
		expect(history.active).toEqual({
			plan: 'max',
			until: now - 1000 + 30 * day,
			source: 'purchase',
			ref: ''
		});
	});

	test('no passes means nothing active', () => {
		expect(passHistory(1, [], [], now)).toEqual({ entries: [], active: null });
	});
});

describe('admin user gifts', () => {
	const gifts = [
		{ code: 'OLD', kind: 'pro', days: 10, redeemedAt: now - 20 * day },
		{ code: 'NEW', kind: 'max', days: 30, redeemedAt: now - day },
		{ code: 'RESET', kind: 'reset', days: 1, redeemedAt: now - 5 * day }
	];

	test('shows which gift still runs and which ended', () => {
		const passes = passHistory(42, gifts, [], now);
		const rows = giftHistory(gifts, passes, now);
		expect(rows.map((gift) => gift.status)).toEqual(['ended', 'active', 'reset']);
		expect(rows[0].until).toBe(now - 10 * day);
		expect(rows[1].until).toBe(now + 29 * day);
		expect(rows[2].until).toBeNull();
	});

	test('a gift folded into a later pass is merged, not active', () => {
		const chained = [
			{ code: 'BASE', kind: 'pro', days: 30, redeemedAt: now - 10 * day },
			{ code: 'TOP', kind: 'max', days: 5, redeemedAt: now - 5 * day }
		];
		const passes = passHistory(42, chained, [], now);
		const rows = giftHistory(chained, passes, now);
		expect(rows.map((gift) => gift.status)).toEqual(['merged', 'active']);
		expect(rows[0].until).toBe(now + 20 * day);
		expect(rows[1].until).toBe(now + 25 * day);
	});
});

describe('admin user limits', () => {
	const roles = [{ subject: 'email:a@b.de', role: 'editor' as const, grantedAt: 1 }];

	test('finds the direct grant for the identity', () => {
		expect(grantFor(userIdentity({ subject: 'email:A@b.de' }), roles)).toEqual(roles[0]);
		expect(grantFor(userIdentity({ subject: 'tg:1' }), roles)).toBeNull();
		expect(grantFor(userIdentity({}), roles)).toBeNull();
	});

	test('the higher of grant and pass wins', () => {
		expect(userLimits(null, null, 0, 20)).toMatchObject({
			role: 'free',
			limit: null,
			unlimited: false
		});
		expect(userLimits(null, { plan: 'pro' }, 5, 20)).toMatchObject({
			role: 'pro',
			limit: 20,
			used24h: 5
		});
		expect(userLimits(roles[0], { plan: 'pro' }, 5, 20)).toMatchObject({
			role: 'editor',
			unlimited: true,
			limit: null
		});
	});
});

describe('admin user list', () => {
	const row = {
		uid: 7,
		firstAt: now - 9 * day,
		lastAt: now - day,
		events: 12,
		role: 'editor',
		login: { subject: 'email:Ann@example.org', name: 'Ann', provider: 'google' },
		firstName: '',
		username: null
	};

	test('a direct role counts at once, whatever the last visit said', () => {
		const roles = new Map([['email:ann@example.org', 'admin']]);
		expect(listPerson(row, { roles, invites: [] })).toMatchObject({
			label: 'Ann',
			subject: 'email:ann@example.org',
			role: 'admin',
			formerRole: null
		});
	});

	test('a role that was removed is not shown as if it still counted', () => {
		expect(listPerson(row, { roles: new Map(), invites: [] })).toMatchObject({
			role: 'free',
			formerRole: 'editor'
		});
		// A paid plan is not a direct role: the last visit is the best there is.
		expect(listPerson({ ...row, role: 'max' }, { roles: new Map(), invites: [] })).toMatchObject({
			role: 'max',
			formerRole: null
		});
	});

	test('without the list of roles the last visit has to do', () => {
		expect(listPerson(row, { roles: null, invites: [] })).toMatchObject({
			role: 'editor',
			formerRole: null
		});
	});

	test('a role built into the site counts without a stored one', () => {
		const before = process.env.FALLBACK_ROLE_GRANTS;
		process.env.FALLBACK_ROLE_GRANTS = `${grantHash('email:ann@example.org')}:admin`;
		try {
			expect(builtInRole(userIdentity(row.login))).toBe('admin');
			expect(listPerson(row, { roles: new Map(), invites: [] })).toMatchObject({
				role: 'admin',
				formerRole: null
			});
			expect(
				listPerson(row, { roles: new Map([['email:ann@example.org', 'editor']]), invites: [] }).role
			).toBe('editor');
		} finally {
			if (before === undefined) delete process.env.FALLBACK_ROLE_GRANTS;
			else process.env.FALLBACK_ROLE_GRANTS = before;
		}
		expect(builtInRole(userIdentity({}))).toBeNull();
	});
});

describe('access through an invite', () => {
	const invite = (telegramId: number, more = {}) => ({
		code: `code-${telegramId}`,
		telegramId,
		createdBy: 1,
		username: '',
		createdAt: now - 10 * day,
		expiresAt: now + 5 * day,
		usedAt: null as number | null,
		revokedAt: null as number | null,
		...more
	});
	const row = (uid: number, subject: string, more = {}) => ({
		uid,
		firstAt: now - 9 * day,
		lastAt: now - uid,
		events: 3,
		role: 'editor',
		login: { subject, name: `Person ${uid}`, provider: 'telegram' },
		firstName: '',
		username: null,
		...more
	});
	const redeemed = invite(4242, { usedAt: now - day });

	test('lasts from redeeming it to its end, for 30 days at most', () => {
		expect(invitedUntil([redeemed], 4242, now)).toBe(now + 5 * day);
		expect(invitedUntil([invite(4242)], 4242, now)).toBeNull();
		expect(invitedUntil([redeemed], 7, now)).toBeNull();
		expect(invitedUntil([{ ...redeemed, telegramId: 0 }], null, now)).toBeNull();
		const old = invite(4242, { usedAt: now - 31 * day, expiresAt: now + 20 * day });
		expect(invitedUntil([old], 4242, now)).toBeNull();
		// Of several invites the one that lasts longest counts.
		expect(invitedUntil([old, redeemed], 4242, now)).toBe(now + 5 * day);
	});

	test('makes somebody an editor in the list of users', () => {
		const person = row(5, 'tg:4242');
		const sources = { roles: new Map(), now };
		expect(listPerson(person, { ...sources, invites: [redeemed] })).toMatchObject({
			role: 'editor',
			formerRole: null
		});
		expect(listPerson(person, { ...sources, invites: [] })).toMatchObject({
			role: 'free',
			formerRole: 'editor'
		});
		// Not known whether an invite gives the role: nothing is claimed.
		expect(listPerson(person, { ...sources, invites: null })).toMatchObject({
			role: 'editor',
			formerRole: null
		});
	});

	test('a part that cannot be read is unknown, not empty', () => {
		const stored = [{ subject: 'email:Ann@example.org', role: 'admin' as const, grantedAt: 1 }];
		const sources = roleSources({ ok: true, data: stored }, { ok: false, error: 'HTTP 503' });
		expect(sources.roles?.get('email:ann@example.org')).toBe('admin');
		expect(sources.invites).toBeNull();
		expect(roleSources({ ok: false, error: 'x' }, { ok: true, data: [] })).toEqual({
			roles: null,
			invites: []
		});
	});

	test('everybody with extra rights stands in one list, once', () => {
		const roles = [
			{ subject: 'email:Ann@example.org', role: 'admin' as const, grantedAt: now - 3 * day },
			{ subject: 'tg:99', role: 'editor' as const, grantedAt: 1 }
		];
		const invites = [redeemed, invite(99, { usedAt: now - day }), invite(55, { username: 'Eve' })];
		const people = [row(1, 'tg:4242'), row(2, 'tg:77'), row(3, 'tg:4242')].map((user) =>
			listPerson(user, { roles: null, invites: null, now })
		);
		const holders = roleHolders({ roles, invites, people, self: 'email:ann@example.org', now });
		expect(holders.map(({ subject, role, source }) => `${subject} ${role} ${source}`)).toEqual([
			'tg:4242 editor invite',
			'email:ann@example.org admin direct',
			'tg:99 editor direct'
		]);
		// The latest sign-in knows the name; a role without a date shows none.
		expect(holders[0]).toMatchObject({ name: 'Person 1', uid: 1, until: now + 5 * day });
		expect(holders[1]).toMatchObject({ self: true, name: null, uid: null, since: now - 3 * day });
		expect(holders[2]).toMatchObject({ since: null, until: null });
	});

	test('a role built into the site is listed for everybody who has signed in', () => {
		const before = process.env.FALLBACK_ROLE_GRANTS;
		process.env.FALLBACK_ROLE_GRANTS = `${grantHash('tg:77')}:admin`;
		try {
			const people = [listPerson(row(2, 'tg:77'), { roles: new Map(), invites: [], now })];
			expect(roleHolders({ roles: [], invites: [], people, self: null, now })).toMatchObject([
				{ subject: 'tg:77', role: 'admin', source: 'site', since: null }
			]);
		} finally {
			if (before === undefined) delete process.env.FALLBACK_ROLE_GRANTS;
			else process.env.FALLBACK_ROLE_GRANTS = before;
		}
	});
});

describe('where a pass comes from', () => {
	const event = (kind: string, target: string, at: number) => ({
		at,
		role: 'free',
		kind,
		target,
		detail: {}
	});
	const payment = (payload: string, date: number) => ({ payload, date });

	test('a recorded purchase counts when Telegram has forgotten the payment', () => {
		const history = [
			event('app_open', '/viz', now - day),
			event('pass_purchase', 'max', now - 9 * day),
			event('pass_purchase', 'something-else', now - 10 * day)
		];
		expect(knownPurchases(5, history, [])).toEqual([payment('mn:max:5', now - 9 * day)]);
	});

	test('the payment and the event of one purchase are not counted twice', () => {
		const history = [event('pass_purchase', 'pro', now - 3_600_000)];
		const known = knownPurchases(5, history, [
			payment('mn:pro:5', now - 3_600_000 - 40_000),
			payment('mn:pro:6', now - 3_600_000)
		]);
		expect(known).toEqual([
			payment('mn:pro:5', now - 3_600_000),
			payment('mn:pro:6', now - 3_600_000)
		]);
	});

	test('the reward for ten invites is a week of Pro from the day it came', () => {
		const rewards = [
			{ kind: 'referral10', grantedAt: now - 3 * day },
			{ kind: 'unknown', grantedAt: now - day }
		];
		const { entries, active } = passHistory(5, [], [], now, rewards);
		expect(entries).toHaveLength(1);
		expect(entries[0]).toMatchObject({ source: 'reward', plan: 'pro', days: 7 });
		expect(active).toMatchObject({ source: 'reward', plan: 'pro', until: now + 4 * day });
	});

	test('the stored pass wins when it ends later, and keeps the source that is known', () => {
		const known = passHistory(5, [], [payment('mn:pro:5', now - 5 * day)], now);
		expect(countingPass(known, null, now)).toEqual(known.active);
		expect(countingPass(known, { plan: 'max', exp: now + day }, now)).toEqual(known.active);
		// The same purchase, stored a minute later.
		const stored = { plan: 'pro' as const, exp: now + 25 * day + 60_000 };
		expect(countingPass(known, stored, now)).toMatchObject({
			source: 'purchase',
			until: stored.exp
		});
		expect(countingPass(known, { plan: 'max', exp: now + 29 * day }, now)).toMatchObject({
			source: 'stored',
			plan: 'max'
		});
	});

	test('a stored pass that is over changes nothing', () => {
		const none = passHistory(5, [], [], now);
		expect(countingPass(none, { plan: 'max', exp: now - 1 }, now)).toBeNull();
	});

	test('a plan from the last visit counts for as long as a pass lasts', () => {
		expect(seenPlan('pro', now - 2 * day, now)).toBe('pro');
		expect(seenPlan('max', now - 31 * day, now)).toBeNull();
		expect(seenPlan('admin', now, now)).toBeNull();
		expect(seenPlan('pro', null, now)).toBeNull();
		expect(seenPlan(null, now, now)).toBeNull();
	});
});
