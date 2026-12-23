import { describe, expect, test } from 'bun:test';
import { grantHash } from '#lib/server/auth/identityGrants.js';
import {
	builtInRole,
	giftHistory,
	grantFor,
	listPerson,
	passHistory,
	routeUid,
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
		expect(userLimits(null, { plan: 'pro', until: now }, 5, 20)).toMatchObject({
			role: 'pro',
			limit: 20,
			used24h: 5
		});
		expect(userLimits(roles[0], { plan: 'pro', until: now }, 5, 20)).toMatchObject({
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
		expect(listPerson(row, roles)).toMatchObject({
			label: 'Ann',
			subject: 'email:ann@example.org',
			role: 'admin',
			formerRole: null
		});
	});

	test('a role that was removed is not shown as if it still counted', () => {
		expect(listPerson(row, new Map())).toMatchObject({ role: 'free', formerRole: 'editor' });
		// A paid plan is not a direct role: the last visit is the best there is.
		expect(listPerson({ ...row, role: 'max' }, new Map())).toMatchObject({
			role: 'max',
			formerRole: null
		});
	});

	test('without the list of roles the last visit has to do', () => {
		expect(listPerson(row, null)).toMatchObject({ role: 'editor', formerRole: null });
	});

	test('a role built into the site counts without a stored one', () => {
		const before = process.env.FALLBACK_ROLE_GRANTS;
		process.env.FALLBACK_ROLE_GRANTS = `${grantHash('email:ann@example.org')}:admin`;
		try {
			expect(builtInRole(userIdentity(row.login))).toBe('admin');
			expect(listPerson(row, new Map())).toMatchObject({ role: 'admin', formerRole: null });
			expect(listPerson(row, new Map([['email:ann@example.org', 'editor']])).role).toBe('editor');
		} finally {
			if (before === undefined) delete process.env.FALLBACK_ROLE_GRANTS;
			else process.env.FALLBACK_ROLE_GRANTS = before;
		}
		expect(builtInRole(userIdentity({}))).toBeNull();
	});
});
