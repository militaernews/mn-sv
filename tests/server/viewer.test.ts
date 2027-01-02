import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { accountUid, signedAccess, verifyAccess, type Access } from '#lib/server/auth/access.js';
import {
	ROLE_RECHECK_MS,
	isRoleBacked,
	mergeStoredPass,
	passAccount,
	reconcilePass
} from '#lib/server/auth/identity.js';
import {
	requireRight,
	requireSignedIn,
	resolveViewer,
	viewerFrom,
	viewerPayload
} from '#lib/server/auth/viewer.js';
import { invalidate } from '#lib/server/core/cache.js';
import { normalizePassExp } from '#lib/server/data/dataApi.js';
import { ANONYMOUS } from '#lib/rights.js';

const TOKEN = 'viewer-test-token';
const HOUR = 3_600_000;
const NOW = 1_800_000_000_000;
const originalFetch = globalThis.fetch;

/** A cookie jar that records what the hook sets and deletes. */
function jar(values: Record<string, string> = {}) {
	const store = new Map(Object.entries(values));
	const deleted: string[] = [];
	return {
		store,
		deleted,
		get: (key: string) => store.get(key),
		set: (key: string, value: string) => void store.set(key, value),
		delete: (key: string) => {
			deleted.push(key);
			store.delete(key);
		}
	};
}

const sign = (body: string) => createHmac('sha256', TOKEN).update(body).digest('base64url');
function session(sub: string, extra: Record<string, unknown> = {}) {
	const body = Buffer.from(
		JSON.stringify({
			sub,
			name: `User ${sub}`,
			provider: 'telegram',
			exp: Date.now() + HOUR,
			...extra
		})
	).toString('base64url');
	return `${body}.${sign(body)}`;
}

/** Serve `/role` and `/pass` from maps; `null` simulates an outage. */
function roleStore(roles: Record<string, string> | null, passes: Record<string, unknown> = {}) {
	globalThis.fetch = (async (url: string | URL) => {
		if (!roles) throw new Error('connection refused');
		const parsed = new URL(String(url));
		if (parsed.pathname.endsWith('/pass')) {
			return Response.json({ pass: passes[parsed.searchParams.get('uid') ?? ''] ?? null });
		}
		return Response.json({ role: roles[parsed.searchParams.get('subject') ?? ''] ?? null });
	}) as typeof fetch;
}

beforeEach(() => {
	process.env.TELEGRAM_BOT_TOKEN = TOKEN;
	process.env.API_BASE_URL = 'http://data.test';
	invalidate();
});
afterEach(() => {
	globalThis.fetch = originalFetch;
});

describe('pass format', () => {
	test('passes issued before the optional fields still verify', () => {
		const legacy = signedAccess({ uid: 7, plan: 'max', exp: Date.now() + HOUR });
		expect(verifyAccess(legacy)).toMatchObject({ uid: 7, plan: 'max' });
		expect(verifyAccess(legacy)?.src).toBeUndefined();
	});

	test('optional fields round-trip and malformed ones are dropped', () => {
		const exp = Date.now() + HOUR;
		const full = verifyAccess(
			signedAccess({ uid: 1, plan: 'editor', exp, src: 'role', chk: 5, base: { plan: 'max', exp } })
		);
		expect(full).toEqual({
			uid: 1,
			plan: 'editor',
			exp,
			src: 'role',
			chk: 5,
			base: { plan: 'max', exp }
		});
		const odd = verifyAccess(
			signedAccess({ uid: 1, plan: 'pro', exp, base: { plan: 'free', exp } } as unknown as Access)
		);
		expect(odd?.base).toBeUndefined();
	});
});

describe('role reconciliation', () => {
	const uid = 5;
	const paid: Access = { uid, plan: 'max', exp: NOW + HOUR };

	test('a granted role upgrades a paid pass and remembers it', () => {
		const next = reconcilePass(paid, 'editor', true, uid, NOW);
		expect(next).toMatchObject({
			uid: 5,
			plan: 'editor',
			src: 'role',
			chk: NOW,
			base: { plan: 'max', exp: paid.exp }
		});
	});

	test('a revoked role restores the paid pass it replaced', () => {
		const granted = reconcilePass(paid, 'admin', true, uid, NOW)!;
		expect(reconcilePass(granted, null, true, uid, NOW + 1)).toEqual(paid);
	});

	test('a revoked role without an earlier pass drops the pass', () => {
		const granted = reconcilePass(null, 'admin', true, uid, NOW)!;
		expect(reconcilePass(granted, null, true, uid, NOW + 1)).toBeNull();
		// Legacy admin passes have no `src` but only ever came from the role store.
		const legacy: Access = { uid, plan: 'admin', exp: NOW + HOUR };
		expect(isRoleBacked(legacy)).toBe(true);
		expect(reconcilePass(legacy, null, true, uid, NOW)).toBeNull();
	});

	test('a role can be lowered, e.g. admin to editor', () => {
		const granted = reconcilePass(null, 'admin', true, uid, NOW)!;
		expect(reconcilePass(granted, 'editor', true, uid, NOW + 1)?.plan).toBe('editor');
	});

	test('an outage never drops or lowers a right', () => {
		const granted = reconcilePass(null, 'admin', true, uid, NOW)!;
		expect(reconcilePass(granted, null, false, uid, NOW + 1)).toBe(granted);
		expect(reconcilePass(granted, 'editor', false, uid, NOW + 1)).toBe(granted);
	});

	test('passes from elsewhere are kept: purchases and editor invites', () => {
		expect(reconcilePass(paid, null, true, uid, NOW)).toBe(paid);
		const invited: Access = { uid, plan: 'editor', exp: NOW + HOUR };
		expect(isRoleBacked(invited)).toBe(false);
		expect(reconcilePass(invited, null, true, uid, NOW)).toBe(invited);
		expect(reconcilePass(invited, 'editor', true, uid, NOW)).toBe(invited);
	});
});

describe('stored passes', () => {
	const stored = { plan: 'max' as const, exp: NOW + HOUR };

	test('a pass stored for the account restores a missing cookie pass', () => {
		expect(mergeStoredPass(null, stored, 5, NOW)).toEqual({ uid: 5, plan: 'max', exp: stored.exp });
	});

	test('a stored pass never shortens or lowers a running one', () => {
		const running: Access = { uid: 5, plan: 'max', exp: NOW + 2 * HOUR };
		expect(mergeStoredPass(running, stored, 5, NOW)).toBe(running);
		const pro: Access = { uid: 5, plan: 'pro', exp: NOW + HOUR };
		expect(mergeStoredPass(pro, { plan: 'max', exp: NOW + 2 * HOUR }, 5, NOW)).toMatchObject({
			plan: 'max'
		});
	});

	test('the account uid is used for passes of every provider', () => {
		const google = { provider: 'google' as const, sub: 'google-sub-1' };
		expect(passAccount(google)).toBe(accountUid(google));
		expect(passAccount({ provider: 'telegram', sub: '123' })).toBe(123);
	});

	test('a role pass keeps its plan and end and takes the account uid', () => {
		const granted: Access = {
			uid: 99,
			plan: 'admin',
			exp: NOW + 2 * HOUR,
			src: 'role',
			chk: NOW
		};
		expect(mergeStoredPass(granted, stored, 5, NOW)).toMatchObject({
			uid: 5,
			plan: 'admin',
			exp: granted.exp,
			base: { plan: 'max', exp: stored.exp }
		});
	});

	test('a stored pass is kept as the base a role restores', () => {
		const granted: Access = {
			uid: 5,
			plan: 'admin',
			exp: NOW + HOUR,
			src: 'role',
			chk: NOW,
			base: { plan: 'pro', exp: NOW + 1 }
		};
		expect(mergeStoredPass(granted, stored, 5, NOW)?.base).toEqual({
			plan: 'max',
			exp: stored.exp
		});
		// An older stored pass leaves the base alone.
		const older = { plan: 'pro' as const, exp: NOW + 1 };
		expect(mergeStoredPass(granted, older, 5, NOW)).toBe(granted);
	});

	test('an expired stored pass changes nothing', () => {
		expect(mergeStoredPass(null, { plan: 'pro', exp: NOW - 1 }, 5, NOW)).toBeNull();
	});

	test('the bot-stored pass reaches the viewer cookie', async () => {
		roleStore({}, { '42': { plan: 'max', exp: Date.now() + HOUR } });
		const cookies = jar({ 'mn-session': session('42') });
		const viewer = await resolveViewer(cookies as never);
		expect(viewer).toMatchObject({ signedIn: true, role: 'max', uid: 42 });
		expect(verifyAccess(cookies.store.get('mn-access'))).toMatchObject({ plan: 'max', uid: 42 });
	});

	test('a stored pass is restored for a Google account as well', async () => {
		const google = { provider: 'google' as const, sub: 'google-sub-1' };
		const uid = accountUid(google);
		roleStore({}, { [String(uid)]: { plan: 'max', exp: Date.now() + HOUR } });
		const cookies = jar({ 'mn-session': session(google.sub, { provider: 'google' }) });
		const viewer = await resolveViewer(cookies as never);
		expect(viewer).toMatchObject({ signedIn: true, role: 'max', uid });
		expect(verifyAccess(cookies.store.get('mn-access'))).toMatchObject({ plan: 'max', uid });
	});

	test('a role grant for a Google account uses the same uid as its stored pass', async () => {
		const google = { provider: 'google' as const, sub: 'google-role-1' };
		const uid = accountUid(google);
		roleStore(
			{ [`google:${google.sub}`]: 'admin' },
			{ [String(uid)]: { plan: 'max', exp: Date.now() + 2 * HOUR } }
		);
		const cookies = jar({ 'mn-session': session(google.sub, { provider: 'google' }) });
		const viewer = await resolveViewer(cookies as never);
		expect(viewer).toMatchObject({ signedIn: true, role: 'admin', uid });
		const pass = verifyAccess(cookies.store.get('mn-access'));
		expect(pass).toMatchObject({ uid, plan: 'admin', src: 'role' });
		expect(pass?.base?.plan).toBe('max');
	});

	test('a pass stored in seconds is still read as milliseconds', async () => {
		const expSeconds = Math.floor((Date.now() + HOUR) / 1000);
		roleStore({}, { '43': { plan: 'pro', exp: expSeconds } });
		const cookies = jar({ 'mn-session': session('43') });
		const viewer = await resolveViewer(cookies as never);
		expect(viewer).toMatchObject({ signedIn: true, role: 'pro' });
		expect(verifyAccess(cookies.store.get('mn-access'))?.exp).toBe(expSeconds * 1000);
	});

	test('normalises both units explicitly', () => {
		expect(normalizePassExp(1_800_000_000)).toBe(1_800_000_000_000);
		expect(normalizePassExp(1_800_000_000_000)).toBe(1_800_000_000_000);
		expect(normalizePassExp(0)).toBe(0);
	});
});

describe('resolveViewer', () => {
	test('anonymous visitors get no rights and lose a stray pass', async () => {
		const cookies = jar({
			'mn-access': signedAccess({ uid: 1, plan: 'admin', exp: Date.now() + HOUR })
		});
		const viewer = await resolveViewer(cookies as never);
		expect(viewer).toBe(ANONYMOUS);
		expect(cookies.deleted).toContain('mn-access');
	});

	test('tampered or expired cookies are cleared', async () => {
		const tampered = jar({ 'mn-session': `${session('9')}x`, 'mn-access': 'bad.token' });
		expect((await resolveViewer(tampered as never)).signedIn).toBe(false);
		expect(tampered.deleted).toEqual(expect.arrayContaining(['mn-session', 'mn-access']));

		const expired = jar({ 'mn-session': session('9', { exp: Date.now() - 1 }) });
		expect((await resolveViewer(expired as never)).signedIn).toBe(false);
		expect(expired.deleted).toContain('mn-session');
	});

	test('a stored role becomes the viewer rights and a role-backed pass', async () => {
		roleStore({ 'tg:42': 'admin' });
		const cookies = jar({ 'mn-session': session('42') });
		const viewer = await resolveViewer(cookies as never);
		expect(viewer).toMatchObject({ signedIn: true, id: '42', role: 'admin', provider: 'telegram' });
		expect(viewer.rights.has('admin')).toBe(true);
		expect(verifyAccess(cookies.store.get('mn-access'))).toMatchObject({
			plan: 'admin',
			src: 'role'
		});
	});

	test('a data-API outage keeps the signed-in viewer and their rights', async () => {
		roleStore(null);
		const pass = signedAccess({ uid: 42, plan: 'admin', exp: Date.now() + HOUR });
		const cookies = jar({ 'mn-session': session('42'), 'mn-access': pass });
		const viewer = await resolveViewer(cookies as never);
		expect(viewer.signedIn).toBe(true);
		expect(viewer.rights.has('admin')).toBe(true);
		expect(cookies.deleted).toEqual([]);
	});

	test('a revoked role ends once the pass is due for a re-check', async () => {
		const fresh = signedAccess({
			uid: 42,
			plan: 'admin',
			exp: Date.now() + HOUR,
			src: 'role',
			chk: Date.now()
		});
		roleStore({});
		// Within the re-check window the pass is trusted without a lookup.
		const early = await resolveViewer(
			jar({ 'mn-session': session('42'), 'mn-access': fresh }) as never
		);
		expect(early.role).toBe('admin');

		const due = signedAccess({
			uid: 42,
			plan: 'admin',
			exp: Date.now() + HOUR,
			src: 'role',
			chk: Date.now() - ROLE_RECHECK_MS - 1
		});
		const cookies = jar({ 'mn-session': session('42'), 'mn-access': due });
		const late = await resolveViewer(cookies as never);
		expect(late.role).toBe('free');
		expect(late.rights.size).toBe(0);
		expect(cookies.deleted).toContain('mn-access');
	});
});

describe('viewer pictures', () => {
	test('the session avatar reaches the viewer and its payload', () => {
		const signedIn = viewerFrom(
			{
				sub: '42',
				name: 'Ada',
				provider: 'telegram',
				picture: 'https://t.me/i/userpic/320/ada.jpg',
				exp: Date.now() + HOUR
			},
			null
		);
		expect(signedIn.picture).toBe('https://t.me/i/userpic/320/ada.jpg');
		expect(viewerPayload(signedIn).user).toEqual({
			sub: '42',
			name: 'Ada',
			provider: 'telegram',
			picture: 'https://t.me/i/userpic/320/ada.jpg'
		});
		expect(viewerPayload(ANONYMOUS).user).toBeNull();
	});

	test('a session without a picture reports null', () => {
		const signedIn = viewerFrom(
			{ sub: '42', name: 'Ada', provider: 'google', exp: Date.now() + HOUR },
			null
		);
		expect(signedIn.picture).toBeNull();
		expect(viewerPayload(signedIn).user?.picture).toBeNull();
	});
});

describe('guards', () => {
	const status = (fn: () => unknown) => {
		try {
			fn();
		} catch (err) {
			return (err as { status?: number }).status;
		}
		return 200;
	};

	test('requireRight answers 401 for anonymous and 403 for missing rights', async () => {
		roleStore({});
		const pro = await resolveViewer(
			jar({
				'mn-session': session('7'),
				'mn-access': signedAccess({ uid: 7, plan: 'pro', exp: Date.now() + HOUR })
			}) as never
		);
		expect(status(() => requireRight({ viewer: ANONYMOUS }, 'apps'))).toBe(401);
		expect(status(() => requireSignedIn({ viewer: ANONYMOUS }))).toBe(401);
		expect(status(() => requireRight({ viewer: pro }, 'apps'))).toBe(200);
		expect(status(() => requireRight({ locals: { viewer: pro } }, 'admin'))).toBe(403);
	});
});
