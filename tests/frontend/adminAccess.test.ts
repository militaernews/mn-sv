import { describe, expect, test } from 'bun:test';
import {
	contactOf,
	HOLDER_COLUMNS,
	inviteAccessEnd,
	inviteOrder,
	inviteState,
	plainSubject,
	readIdentity,
	type Holder,
	type InviteTimes
} from '#lib/admin/access.js';
import { daysText } from '#lib/admin/labels.js';
import { inOrder } from '#lib/admin/order.js';

const day = 86_400_000;
const now = Date.UTC(2026, 11, 1, 12);

describe('whom an entry means', () => {
	test('an address or a number, however it was copied', () => {
		const email = {
			provider: 'google',
			value: 'ann@example.org',
			subject: 'email:ann@example.org'
		};
		expect(readIdentity('ann@example.org')).toEqual(email as never);
		expect(readIdentity('  Email:Ann@Example.org ')).toEqual(email as never);
		const telegram = { provider: 'telegram', value: '4242', subject: 'tg:4242' };
		for (const text of ['4242', ' 4242 ', 'tg:4242', 'tg://user?id=4242', '0004242'])
			expect(readIdentity(text)).toEqual(telegram as never);
	});

	test('names, handles and half an address mean nobody', () => {
		for (const text of [
			'',
			' ',
			'0',
			'-5',
			'1.5',
			'@ann',
			'Ann',
			'ann@',
			'ann@example',
			'a b@c.de'
		])
			expect(readIdentity(text)).toBeNull();
		expect(readIdentity('1'.repeat(16))).toBeNull();
		expect(readIdentity(`${'a'.repeat(250)}@b.de`)).toBeNull();
	});

	test('an address stands alone, a number says what it is', () => {
		expect(plainSubject('email:ann@example.org')).toBe('ann@example.org');
		expect(plainSubject('tg:4242')).toBe('tg:4242');
	});

	test('two people of one name are told apart by handle, address or number', () => {
		const person = { uid: 7, username: 'ann', email: 'ann@example.org', telegramId: 4242 };
		expect(contactOf(person)).toBe('@ann');
		expect(contactOf({ ...person, username: null })).toBe('ann@example.org');
		expect(contactOf({ ...person, username: null, email: null })).toBe('tg:4242');
		expect(contactOf({ uid: 7, username: null, email: null, telegramId: null })).toBe('#7');
	});
});

describe('who may do more', () => {
	const holder = (name: string | null, more: Partial<Holder> = {}): Holder => ({
		subject: `email:${name ?? 'zoe'}@example.org`,
		role: 'editor',
		source: 'direct',
		since: null,
		until: null,
		self: false,
		name,
		uid: null,
		lastAt: null,
		...more
	});

	test('admins stand first, somebody without a name is sorted by the address', () => {
		const rows = [holder('ben'), holder(null), holder('ann', { role: 'admin' })];
		const names = (order: 'role' | 'name') =>
			inOrder(rows, order, HOLDER_COLUMNS, 'en').map(({ name }) => name);
		expect(names('role')).toEqual(['ann', 'ben', null]);
		expect(names('name')).toEqual(['ann', 'ben', null]);
	});
});

describe('invites', () => {
	const invite = (more: Partial<InviteTimes> = {}): InviteTimes => ({
		createdAt: now - day,
		expiresAt: now + day,
		usedAt: null,
		revokedAt: null,
		...more
	});

	test('are open until something happens to them', () => {
		expect(inviteState(invite(), now)).toBe('open');
		expect(inviteState(invite({ expiresAt: now }), now)).toBe('expired');
		expect(inviteState(invite({ revokedAt: now - 1 }), now)).toBe('revoked');
		// Redeemed in time: that it has ended since does not matter.
		expect(inviteState(invite({ usedAt: now - day, expiresAt: now - 1 }), now)).toBe('used');
	});

	test('give access until they end, for 30 days at most', () => {
		expect(inviteAccessEnd(invite())).toBeNull();
		expect(inviteAccessEnd(invite({ usedAt: now }))).toBe(now + day);
		expect(inviteAccessEnd(invite({ usedAt: now, expiresAt: now + 90 * day }))).toBe(
			now + 30 * day
		);
	});

	test('the open one that ends first stands on top, then what happened last', () => {
		const list = [
			invite({ expiresAt: now - 9 * day }),
			invite({ expiresAt: now + 5 * day }),
			invite({ usedAt: now - 2 * day }),
			invite({ expiresAt: now + day }),
			invite({ revokedAt: now - 4 * day })
		].map((one, id) => ({ ...one, id, state: inviteState(one, now) }));
		expect(inviteOrder(list).map(({ id }) => id)).toEqual([3, 1, 2, 4, 0]);
	});
});

test('days have the right form', () => {
	expect(daysText(1)).toBe('1 day');
	expect(daysText(30)).toBe('30 days');
});
