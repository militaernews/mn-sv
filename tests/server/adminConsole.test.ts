import { afterAll, describe, expect, test } from 'bun:test';
import { giftFields } from '#lib/admin/gifts.js';
import {
	parseGift,
	parseGiftEdit,
	parseInvite,
	parseInviteRevoke,
	parseRoleGrant,
	parseRoleRevoke
} from '#lib/server/admin/forms.js';

const originalFetch = globalThis.fetch;
afterAll(() => {
	globalThis.fetch = originalFetch;
});

const form = (fields: Record<string, string>) => {
	const data = new FormData();
	for (const [key, value] of Object.entries(fields)) data.set(key, value);
	return data;
};

describe('admin form validation', () => {
	test('role grants accept Google emails and Telegram ids', () => {
		expect(
			parseRoleGrant(form({ provider: 'google', value: ' A@Example.org ', role: 'editor' }))
		).toEqual({ ok: true, value: { subject: 'email:a@example.org', role: 'editor' } });
		expect(parseRoleGrant(form({ provider: 'telegram', value: '42', role: 'admin' }))).toEqual({
			ok: true,
			value: { subject: 'tg:42', role: 'admin' }
		});
	});

	test('role grants reject bad input with a translated message key', () => {
		expect(parseRoleGrant(form({ provider: 'telegram', value: '-1', role: 'admin' }))).toEqual({
			ok: false,
			message: 'adminRolesInvalidTelegram'
		});
		expect(parseRoleGrant(form({ provider: 'google', value: 'nope', role: 'admin' }))).toEqual({
			ok: false,
			message: 'adminRolesInvalidEmail'
		});
		expect(parseRoleGrant(form({ provider: 'google', value: 'a@b.de', role: 'owner' })).ok).toBe(
			false
		);
		expect(parseRoleGrant(form({ provider: 'github', value: 'a@b.de', role: 'admin' })).ok).toBe(
			false
		);
	});

	test('role revokes take the stored subject verbatim', () => {
		expect(parseRoleRevoke(form({ subject: 'TG:42' }))).toEqual({
			ok: true,
			value: { subject: 'tg:42' }
		});
		expect(parseRoleRevoke(form({ subject: '' })).ok).toBe(false);
		expect(parseRoleRevoke(form({ subject: 'admin' })).ok).toBe(false);
	});

	test('invites need a Telegram id and 1–90 days', () => {
		expect(parseInvite(form({ telegramId: '7', username: '@tester', days: '' }))).toEqual({
			ok: true,
			value: { telegramId: 7, username: 'tester', days: 7 }
		});
		expect(parseInvite(form({ telegramId: 'abc' })).ok).toBe(false);
		expect(parseInvite(form({ telegramId: '7', days: '120' }))).toEqual({
			ok: false,
			message: 'adminFormInvalidDays'
		});
		expect(parseInviteRevoke(form({ code: 'abc_DEF-1' })).ok).toBe(true);
		expect(parseInviteRevoke(form({ code: 'a b' })).ok).toBe(false);
	});

	test('gifts accept a custom code or none, and a known kind', () => {
		const base = { maxUses: 1, validFrom: null, validUntil: null };
		expect(parseGift(form({ kind: 'pro', days: '30', code: '' }))).toEqual({
			ok: true,
			value: { code: null, kind: 'pro', days: 30, ...base }
		});
		expect(parseGift(form({ kind: 'max', code: 'SUMMER-2026' }))).toEqual({
			ok: true,
			value: { code: 'SUMMER-2026', kind: 'max', days: 30, ...base }
		});
		expect(parseGift(form({ kind: 'gold' }))).toEqual({
			ok: false,
			message: 'adminGiftsInvalidKind'
		});
		expect(parseGift(form({ kind: 'pro', code: 'x!' }))).toEqual({
			ok: false,
			message: 'adminGiftsInvalidCode'
		});
	});

	test('gift claims and validity are validated', () => {
		expect(
			parseGift(
				form({
					kind: 'pro',
					maxUses: '5',
					validFrom: '2026-12-20T10:00',
					validUntil: '2026-12-21T10:00',
					tzOffset: '0'
				})
			)
		).toEqual({
			ok: true,
			value: {
				code: null,
				kind: 'pro',
				days: 30,
				maxUses: 5,
				validFrom: Date.UTC(2026, 11, 20, 10),
				validUntil: Date.UTC(2026, 11, 21, 10)
			}
		});
		// The console sends moments in UTC, to the second: they arrive as they were.
		const terms = {
			kind: 'max',
			days: 14,
			maxUses: 0,
			validFrom: Date.UTC(2026, 5, 1, 8, 30, 12),
			validUntil: Date.UTC(2026, 11, 21, 10, 0, 59)
		};
		expect(parseGiftEdit(form(giftFields('WINTER-1', terms)))).toEqual({
			ok: true,
			value: { code: 'WINTER-1', ...terms }
		});
		// A browser east of UTC sends its negative offset: local wall time minus an hour.
		expect(
			parseGift(form({ kind: 'pro', validFrom: '2026-12-20T10:00', tzOffset: '-60' }))
		).toMatchObject({ ok: true, value: { validFrom: Date.UTC(2026, 11, 20, 9) } });
		expect(parseGift(form({ kind: 'pro', maxUses: '-1' }))).toEqual({
			ok: false,
			message: 'adminGiftsInvalidUses'
		});
		expect(parseGift(form({ kind: 'pro', validFrom: 'nope' }))).toEqual({
			ok: false,
			message: 'adminGiftsInvalidDate'
		});
		expect(
			parseGift(
				form({
					kind: 'pro',
					validFrom: '2026-12-21T10:00',
					validUntil: '2026-12-20T10:00'
				})
			)
		).toEqual({ ok: false, message: 'adminGiftsInvalidWindow' });
	});

	test('editing a gift needs its code', () => {
		expect(parseGiftEdit(form({ code: 'SUMMER-2026', kind: 'max', days: '7' }))).toMatchObject({
			ok: true,
			value: { code: 'SUMMER-2026', kind: 'max', days: 7 }
		});
		expect(parseGiftEdit(form({ code: '', kind: 'max' }))).toEqual({
			ok: false,
			message: 'adminGiftsInvalidCode'
		});
	});
});

describe('admin console loading', () => {
	test('a failing section reports why instead of throwing', async () => {
		process.env.API_BASE_URL = 'http://data.test';
		globalThis.fetch = (async (url: string | URL) =>
			String(url).endsWith('/roles')
				? new Response('down', { status: 503 })
				: Response.json({ invites: [{ code: 'c1' }] })) as typeof fetch;
		const { section } = await import('#lib/server/admin/console.js');
		const { listEditorInvites, listRoles } = await import('#lib/server/data/dataApi.js');
		const [roles, invites] = await Promise.all([section(listRoles), section(listEditorInvites)]);
		expect(roles).toEqual({ ok: false, error: 'GET /roles: HTTP 503' });
		expect(invites).toMatchObject({ ok: true, data: [{ code: 'c1' }] });
	});

	test('a missing backend URL is named, not hidden behind empty data', async () => {
		delete process.env.API_BASE_URL;
		const { section } = await import('#lib/server/admin/console.js');
		const { getHealth } = await import('#lib/server/data/dataApi.js');
		expect(await section(getHealth)).toEqual({
			ok: false,
			error: 'API_BASE_URL is not configured'
		});
	});

	test('transport failures are reported without leaking the backend URL', async () => {
		process.env.API_BASE_URL = 'http://secret-host.internal';
		globalThis.fetch = (async () => {
			throw new Error('connect ECONNREFUSED');
		}) as typeof fetch;
		const { section } = await import('#lib/server/admin/console.js');
		const { getServiceStatus } = await import('#lib/server/data/dataApi.js');
		const result = await section(getServiceStatus);
		expect(result).toEqual({ ok: false, error: 'GET /gateway/status: no answer' });
	});

	test('strict telemetry throws while the tolerant read stays empty', async () => {
		process.env.API_BASE_URL = 'http://data.test';
		globalThis.fetch = (async () => new Response('nope', { status: 500 })) as typeof fetch;
		const { readAdminTelemetry } = await import('#lib/server/telemetry/telemetry.js');
		expect((await readAdminTelemetry(3)).total).toBe(0);
		await expect(readAdminTelemetry(3, { strict: true })).rejects.toThrow('500');
	});

	test('admin actions are guarded and tagged with their name', async () => {
		const { adminActions, actionFail, actionOk } = await import('#lib/server/admin/console.js');
		const headers: Record<string, string>[] = [];
		const actions = adminActions({
			save: async () => actionOk('done', 'x'),
			broken: async () => actionFail(400, 'bad')
		});
		const { ANONYMOUS, rightsFor } = await import('#lib/rights.js');
		const cookies = { get: () => undefined } as unknown as import('@sveltejs/kit').Cookies;
		const eventAs = (role: 'pro' | 'admin') => ({
			request: new Request('http://site.test/admin'),
			cookies,
			locals: {
				viewer: { ...ANONYMOUS, signedIn: true, role, rights: rightsFor(role) }
			} as unknown as App.Locals,
			setHeaders: (h: Record<string, string>) => headers.push(h)
		});
		await expect(actions.save(eventAs('pro'))).rejects.toMatchObject({ status: 403 });
		expect(headers).toEqual([]);
		expect(await actions.save(eventAs('admin'))).toMatchObject({ action: 'save' });
		expect(await actions.broken(eventAs('admin'))).toMatchObject({
			status: 400,
			data: { action: 'broken' }
		});
		expect(headers).toEqual([
			{ 'cache-control': 'private, no-store' },
			{ 'cache-control': 'private, no-store' }
		]);
	});
});

describe('recent error list', () => {
	test('keeps the newest redacted errors, newest first', async () => {
		const original = console.error;
		console.error = () => {};
		try {
			const { clearRecentErrors, logError, recentErrors } =
				await import('#lib/server/core/errorLog.js');
			clearRecentErrors();
			process.env.BACKEND_API_KEY = 'super-secret-key';
			logError('first', new Error('one'), { requestId: 'r1' });
			logError('second', new Error('leaked super-secret-key'), {
				requestId: 'r2',
				status: 502,
				detail: { route: '/admin' }
			});
			const [latest, older] = recentErrors();
			expect(latest).toMatchObject({
				context: 'second',
				status: 502,
				route: '/admin',
				requestId: 'r2',
				message: 'leaked [redacted]'
			});
			expect(older.context).toBe('first');
			for (let i = 0; i < 60; i++) logError('loop', new Error(`e${i}`), { requestId: `x${i}` });
			expect(recentErrors()).toHaveLength(50);
		} finally {
			console.error = original;
		}
	});
});
