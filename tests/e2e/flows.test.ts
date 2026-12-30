import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHash, createHmac } from 'node:crypto';

const BOT_TOKEN = 'flows-bot-token';
const port = 5600 + Math.floor(Math.random() * 400);
const dataPort = port + 500;
const origin = `http://127.0.0.1:${port}`;
const dataUrl = `http://127.0.0.1:${dataPort}`;

const usage = new Map<number, number[]>();
const events: { uid: number; role: string; kind: string; target: string; at: number }[] = [];
const invites = new Map<
	string,
	{
		telegramId: number;
		createdBy: number;
		createdAt: number;
		expiresAt: number;
		usedAt?: number;
		revokedAt?: number;
		username?: string | null;
	}
>();
const referrals = new Map<number, { invited: number; converted: number }>();
/** Display identities the site stored, per uid, for the admin overview. */
const profiles = new Map<string, { firstName: string; username: string | null }>();
interface MockGift {
	kind: string;
	days: number;
	maxUses: number;
	validFrom: number | null;
	validUntil: number | null;
	createdAt: number;
	claims: { uid: string; at: number }[];
}
const gifts = new Map<string, MockGift>();
/** Seed a gift the way /gift/create would, for tests that need one up front. */
function mockGift(
	code: string,
	gift: Partial<Omit<MockGift, 'claims'>> & { claims?: MockGift['claims'] }
) {
	const row: MockGift = {
		kind: 'pro',
		days: 1,
		maxUses: 1,
		validFrom: null,
		validUntil: null,
		createdAt: Date.now(),
		claims: [],
		...gift
	};
	gifts.set(code, row);
	return row;
}
const rewards = new Set<string>();
const deletedAccounts: { subject?: string; userId?: string; uid?: number }[] = [];
const fwdLinks = new Map<
	number,
	{ id: number; author: string; target: string; title: string; createdAt: number }
>();
const fwdClicks: { linkId: number; address: string; at: number }[] = [];
let nextFwdId = 1;
const roles = new Map<string, string>([['tg:42', 'admin']]);
/** Provider keys stored through the site's API, per `subject:provider`. */
const aiKeys = new Map<
	string,
	{
		provider: string;
		key: string;
		hint: string;
		model: string;
		createdAt: number;
		updatedAt: number;
		lastUsedAt: number | null;
	}
>();
/** Every request the fake AI provider received. */
const providerCalls: { path: string; auth: string | null; body: unknown }[] = [];
const collectorSources = new Map(
	[-1001, -1002].map((channelId) => [
		channelId,
		{
			channelId,
			channelName: `Source ${-channelId}`,
			displayName: null,
			username: channelId === -1001 ? 'source_one' : null,
			apiId: 111 as number | null,
			active: channelId === -1001,
			destination: null,
			subscribers: 1200,
			postsPerDay: 3.5,
			crawledAt: null,
			missing: channelId === -1002
		}
	])
);

let server: ReturnType<typeof Bun.spawn> | undefined;
let mockApi: ReturnType<typeof Bun.serve> | undefined;
let aiProvider: ReturnType<typeof Bun.serve> | undefined;

/** Site session is the login; the pass is the role cache derived from it. */
const cookie = (plan: string, uid: number) => {
	const payload = Buffer.from(JSON.stringify({ uid, plan, exp: Date.now() + 3_600_000 })).toString(
		'base64url'
	);
	const signature = createHmac('sha256', BOT_TOKEN).update(payload).digest('base64url');
	const session = Buffer.from(
		JSON.stringify({
			sub: String(uid),
			name: `User ${uid}`,
			provider: 'telegram',
			exp: Date.now() + 3_600_000
		})
	).toString('base64url');
	return `mn-session=${session}.${createHmac('sha256', BOT_TOKEN).update(session).digest('base64url')}; mn-access=${payload}.${signature}`;
};

const sessionCookie = (uid: number, username = 'tester') => {
	const body = Buffer.from(
		JSON.stringify({
			sub: String(uid),
			name: username,
			provider: 'telegram',
			exp: Date.now() + 3_600_000
		})
	).toString('base64url');
	const signature = createHmac('sha256', BOT_TOKEN).update(body).digest('base64url');
	return `mn-session=${body}.${signature}`;
};

const googleSessionCookie = (sub: string) => {
	const body = Buffer.from(
		JSON.stringify({
			sub,
			name: 'Google tester',
			provider: 'google',
			exp: Date.now() + 3_600_000
		})
	).toString('base64url');
	const signature = createHmac('sha256', BOT_TOKEN).update(body).digest('base64url');
	return `mn-session=${body}.${signature}`;
};

function signedInitData(uid: number) {
	const params = new URLSearchParams({
		auth_date: String(Math.floor(Date.now() / 1000)),
		user: JSON.stringify({ id: uid, first_name: 'Tester', username: 'tester' })
	});
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
	const secret = createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
	params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
	return params.toString();
}

/** A session with a chosen remaining lifetime (ms), signed with the bot token. */
const agedSession = (uid: number, remainingMs: number) => {
	const body = Buffer.from(
		JSON.stringify({
			sub: String(uid),
			name: `User ${uid}`,
			provider: 'telegram',
			exp: Date.now() + remainingMs
		})
	).toString('base64url');
	return `mn-session=${body}.${createHmac('sha256', BOT_TOKEN).update(body).digest('base64url')}`;
};

/** WebApp launch data signed the way Telegram does: HMAC('WebAppData', token). */
const signInit = (fields: Record<string, string>) => {
	const params = new URLSearchParams(fields);
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
	const secret = createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
	params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
	return params.toString();
};

/** Login Widget params signed the way Telegram does: HMAC(SHA256(token)). */
const signWidget = (fields: Record<string, string>) => {
	const params = new URLSearchParams({
		auth_date: String(Math.floor(Date.now() / 1000)),
		...fields
	});
	const check = [...params.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `${key}=${value}`)
		.join('\n');
	const secret = createHash('sha256').update(BOT_TOKEN).digest();
	params.set('hash', createHmac('sha256', secret).update(check).digest('hex'));
	return params.toString();
};

const request = (path: string, init: RequestInit = {}) =>
	fetch(`${origin}${path}`, { ...init, signal: AbortSignal.timeout(30_000) });

const json = (path: string, method: string, body: unknown, headers: Record<string, string> = {}) =>
	request(path, {
		method,
		headers: { 'content-type': 'application/json', ...headers },
		body: JSON.stringify(body)
	});

const formPost = (path: string, cookieValue: string) =>
	request(path, {
		method: 'POST',
		redirect: 'manual',
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			cookie: cookieValue
		},
		body: ''
	});

beforeAll(async () => {
	// A fake AI provider: OpenRouter's shape, so the geolocation path runs end
	// to end without a real key or network.
	aiProvider = Bun.serve({
		port: 0,
		hostname: '127.0.0.1',
		async fetch(req) {
			const url = new URL(req.url);
			const body = req.method === 'POST' ? await req.json().catch(() => null) : null;
			providerCalls.push({ path: url.pathname, auth: req.headers.get('authorization'), body });
			if (url.pathname === '/key') {
				const ok = req.headers.get('authorization') === 'Bearer good-provider-key';
				return Response.json(
					ok ? { data: { label: 'test' } } : { error: { message: 'invalid key' } },
					{
						status: ok ? 200 : 401
					}
				);
			}
			if (url.pathname === '/chat/completions') {
				const content = JSON.stringify({
					summary: 'Warehouse district on the east bank.',
					confidence: 0.55,
					candidates: [
						{
							place: 'Exampleabad',
							region: 'Example',
							country: 'Testland',
							lat: 50.1234,
							lng: 30.5678,
							radiusKm: 8,
							confidence: 0.5,
							evidence: ['Blue enamel sign']
						}
					],
					clues: [{ kind: 'text', detail: 'Cyrillic sign' }],
					textFound: ['ТЕСТ'],
					timeEstimate: null,
					nextSteps: ['Check rail lines'],
					caveats: ['Low resolution']
				});
				return Response.json({ choices: [{ message: { content } }] });
			}
			return new Response('not found', { status: 404 });
		}
	});
	mockApi = Bun.serve({
		port: dataPort,
		async fetch(req) {
			const url = new URL(req.url);
			if (url.pathname === '/google/token' && req.method === 'POST') {
				const form = new URLSearchParams(await req.text());
				if (form.get('code') !== 'google-code' || !form.get('code_verifier')) {
					return new Response('bad exchange', { status: 400 });
				}
				return Response.json({ access_token: 'google-access' });
			}
			if (url.pathname === '/google/userinfo' && req.method === 'GET') {
				if (req.headers.get('authorization') !== 'Bearer google-access') {
					return new Response('no token', { status: 401 });
				}
				return Response.json({
					sub: 'google-user-1',
					name: 'Google Tester',
					email: 'google@example.com',
					email_verified: true
				});
			}
			const body = req.method === 'GET' ? {} : await req.json().catch(() => ({}));
			if (url.pathname === '/role' && req.method === 'GET') {
				const subject = String(url.searchParams.get('subject') ?? '');
				let role = roles.get(subject) ?? null;
				if (!role && subject.startsWith('tg:')) {
					const uid = Number(subject.slice('tg:'.length));
					const now = Date.now();
					const active = [...invites.values()].some(
						(invite) =>
							invite.telegramId === uid &&
							invite.usedAt &&
							!invite.revokedAt &&
							invite.expiresAt > now &&
							Math.min(invite.expiresAt, (invite.usedAt ?? 0) + 30 * 86_400_000) > now
					);
					if (active) role = 'editor';
				}
				return Response.json({ role });
			}
			if (url.pathname === '/roles' && req.method === 'GET') {
				return Response.json({
					roles: [...roles].map(([subject, role]) => ({ subject, role, grantedAt: 1 }))
				});
			}
			if (url.pathname === '/role' && req.method === 'POST') {
				const subject = String(body.subject ?? '');
				const role = String(body.role ?? '');
				if (role) roles.set(subject, role);
				else roles.delete(subject);
				return Response.json({ ok: true });
			}
			if (url.pathname === '/newsmix/user' && req.method === 'GET') {
				return Response.json({ user: null });
			}
			if (url.pathname === '/newsmix/user' && req.method === 'PATCH') {
				return Response.json({ ok: true });
			}
			if (url.pathname === '/usage') {
				const uid = Number(url.searchParams.get('uid') ?? body.uid ?? 0);
				if (req.method === 'POST') {
					usage.set(uid, [...(usage.get(uid) ?? []), Date.now()]);
					return Response.json({ ok: true });
				}
				const times = usage.get(uid) ?? [];
				return Response.json({ used: times.length, exported: 0, usedAt: times });
			}
			if (url.pathname === '/event' && req.method === 'POST') {
				events.push({
					uid: Number(body.uid ?? 0),
					role: String(body.role ?? 'free'),
					kind: String(body.kind),
					target: String(body.target ?? ''),
					at: Number(body.at ?? Date.now())
				});
				return Response.json({ ok: true });
			}
			if (url.pathname === '/user/profile' && req.method === 'POST') {
				profiles.set(String(body.uid), {
					firstName: String(body.firstName ?? ''),
					username: (body.username as string | null) ?? null
				});
				return Response.json({ ok: true });
			}
			if (url.pathname === '/admin/users' && req.method === 'GET') {
				return Response.json({
					users: [
						{
							uid: 31337,
							firstAt: 1,
							lastAt: Date.now(),
							events: 3,
							role: 'pro',
							login: { subject: 'email:ada@example.org', name: 'Ada Admin', provider: 'google' },
							firstName: 'Ada',
							username: 'ada_admin'
						}
					]
				});
			}
			if (url.pathname === '/admin/user' && req.method === 'GET') {
				if (url.searchParams.get('uid') !== '31337') return new Response('nope', { status: 400 });
				return Response.json({
					uid: 31337,
					login: { subject: 'email:ada@example.org', name: 'Ada Admin', provider: 'google' },
					events: 1,
					firstAt: 1,
					lastAt: Date.now(),
					usage: { used24h: 4, usedTotal: 9, exported: 1, usedAt: [], lastUsedAt: Date.now() },
					referrals: { invited: 2, converted: 1 },
					rewards: [],
					gifts: [{ code: 'ADA30', kind: 'pro', days: 30, redeemedAt: Date.now() - 1000 }],
					firstName: 'Ada',
					username: 'ada_admin',
					history: [{ at: Date.now(), role: 'pro', kind: 'app_open', target: 'geo', detail: {} }]
				});
			}
			if (url.pathname === '/admin/collectors' && req.method === 'GET') {
				const now = Math.floor(Date.now() / 1000);
				return Response.json({
					accounts: [
						{
							apiId: 111,
							name: 'Collector One',
							assigned: 2,
							active: 1,
							status: {
								userId: 5,
								username: 'collector_one',
								premium: true,
								channels: 480,
								supergroups: 5,
								groups: 2,
								slotLimit: 1000,
								sourcesMissing: 1,
								missingSample: 'hidden_channel',
								lastError: 'FloodWait 30',
								updatedAt: now - 60
							},
							slotsUsed: 485,
							healthy: true,
							daily: [{ day: new Date().toISOString().slice(0, 10), posts: 42 }],
							posts30d: 42
						},
						{
							apiId: 222,
							name: 'Collector Two',
							assigned: 0,
							active: 0,
							status: null,
							slotsUsed: null,
							healthy: false,
							daily: [],
							posts30d: 0
						}
					],
					unassigned: 0,
					runs: [
						{
							kind: 'crawl',
							startedAt: now - 600,
							finishedAt: now - 300,
							done: 9,
							failed: 1,
							added: 2
						}
					],
					tables: { status: true, daily: true, runs: true, profiles: true },
					now
				});
			}
			if (url.pathname === '/admin/collectors/sources' && req.method === 'GET') {
				const rows = [...collectorSources.values()].filter(
					(row) =>
						!url.searchParams.get('api_id') || String(row.apiId) === url.searchParams.get('api_id')
				);
				return Response.json({ sources: rows, total: rows.length, page: 0, pageSize: 50 });
			}
			if (url.pathname === '/admin/collectors/assign' && req.method === 'POST') {
				const ids = body.channel_ids as number[];
				if (![111, 222].includes(Number(body.api_id)))
					return Response.json({ error: 'unknown account' }, { status: 400 });
				let moved = 0;
				for (const id of ids) {
					const row = collectorSources.get(id);
					if (row) {
						row.apiId = Number(body.api_id);
						moved += 1;
					}
				}
				return Response.json({ moved, apiId: body.api_id });
			}
			if (url.pathname === '/telemetry') {
				const byKind = new Map<string, number>();
				const byRole = new Map<string, number>();
				const byUid = new Map<number, { role: string; count: number }>();
				for (const event of events) {
					byKind.set(event.kind, (byKind.get(event.kind) ?? 0) + 1);
					byRole.set(event.role, (byRole.get(event.role) ?? 0) + 1);
					if (event.uid) {
						const row = byUid.get(event.uid) ?? { role: event.role, count: 0 };
						row.count += 1;
						byUid.set(event.uid, row);
					}
				}
				const today = new Date().toISOString().slice(0, 10);
				return Response.json({
					total: events.length,
					uniqueUsers: new Set(events.map((event) => event.uid)).size,
					series: [
						{
							date: today,
							count: events.length,
							users: new Set(events.map((event) => event.uid)).size
						}
					],
					byKind: [...byKind],
					byRole: [...byRole],
					byTarget: [],
					byUid: [...byUid]
						.map(([uid, row]) => ({ uid, ...row }))
						.sort((a, b) => b.count - a.count)
						.slice(0, 10),
					recent: events.slice(-50)
				});
			}
			if (url.pathname === '/account/delete' && req.method === 'POST') {
				const ids = body as { subject?: string; userId?: string; uid?: number };
				if (!ids.userId && !ids.subject) {
					return Response.json({ error: 'missing fields' }, { status: 400 });
				}
				deletedAccounts.push(ids);
				return Response.json({ ok: true });
			}
			if (url.pathname === '/editor-invite' && req.method === 'POST') {
				const code = String(body.code);
				invites.set(code, {
					telegramId: Number(body.telegramId),
					createdBy: Number(body.createdBy),
					createdAt: Date.now(),
					expiresAt: Date.now() + Number(body.days ?? 7) * 86_400_000,
					username: body.username ? String(body.username) : null
				});
				return Response.json({ ok: true });
			}
			if (url.pathname === '/editor-invite' && req.method === 'GET') {
				const invite = invites.get(String(url.searchParams.get('code')));
				return invite ? Response.json(invite) : new Response('not found', { status: 404 });
			}
			if (url.pathname === '/editor-invites') {
				return Response.json({
					invites: [...invites].map(([code, value]) => ({ code, ...value }))
				});
			}
			if (url.pathname === '/referrals' && req.method === 'GET') {
				const row = referrals.get(Number(url.searchParams.get('uid'))) ?? {
					invited: 0,
					converted: 0
				};
				return Response.json(row);
			}
			if (url.pathname === '/referral/invite' && req.method === 'POST') {
				const row = referrals.get(Number(body.referrer)) ?? { invited: 0, converted: 0 };
				row.invited++;
				referrals.set(Number(body.referrer), row);
				return Response.json({ ok: true });
			}
			if (url.pathname === '/gift/create' && req.method === 'POST') {
				const existing = gifts.get(String(body.code));
				gifts.set(String(body.code), {
					kind: String(body.kind),
					days: Number(body.days ?? 1),
					maxUses: Number(body.maxUses ?? 1),
					validFrom: body.validFrom ?? null,
					validUntil: body.validUntil ?? null,
					createdAt: existing?.createdAt ?? Date.now(),
					claims: existing?.claims ?? []
				});
				return Response.json({ ok: true });
			}
			if (url.pathname === '/gift/update' && req.method === 'POST') {
				const gift = gifts.get(String(body.code));
				if (!gift) return new Response('not found', { status: 404 });
				Object.assign(gift, {
					kind: String(body.kind),
					days: Number(body.days ?? 1),
					maxUses: Number(body.maxUses ?? 1),
					validFrom: body.validFrom ?? null,
					validUntil: body.validUntil ?? null
				});
				return Response.json({ ok: true });
			}
			if (url.pathname === '/gift' && req.method === 'GET') {
				const gift = gifts.get(String(url.searchParams.get('code')));
				if (!gift) return new Response('not found', { status: 404 });
				return Response.json({ ...gift, uses: gift.claims.length });
			}
			if (url.pathname === '/gift/redeem' && req.method === 'POST') {
				const gift = gifts.get(String(body.code));
				const at = Date.now();
				if (!gift) return Response.json({ error: 'unknown' }, { status: 404 });
				if (gift.validFrom && at < gift.validFrom)
					return Response.json({ error: 'not-started' }, { status: 409 });
				if (gift.validUntil && at > gift.validUntil)
					return Response.json({ error: 'expired' }, { status: 409 });
				if (gift.claims.some((claim) => claim.uid === String(body.uid)))
					return Response.json({ error: 'claimed' }, { status: 409 });
				if (gift.maxUses > 0 && gift.claims.length >= gift.maxUses)
					return Response.json({ error: 'exhausted' }, { status: 409 });
				gift.claims.push({ uid: String(body.uid), at });
				return Response.json({ kind: gift.kind, days: gift.days });
			}
			if (url.pathname === '/gifts' && req.method === 'GET') {
				const list = [...gifts].map(([code, gift]) => ({
					code,
					kind: gift.kind,
					days: gift.days,
					maxUses: gift.maxUses,
					validFrom: gift.validFrom,
					validUntil: gift.validUntil,
					createdAt: gift.createdAt,
					uses: gift.claims.length,
					lastClaimAt: gift.claims.at(-1)?.at ?? null
				}));
				return Response.json({ gifts: list });
			}
			if (url.pathname === '/admin/gift' && req.method === 'GET') {
				const code = String(url.searchParams.get('code'));
				if (code === 'LOOKUP-DOWN') return new Response('unavailable', { status: 503 });
				const gift = gifts.get(code);
				if (!gift) return new Response('not found', { status: 404 });
				const daily = new Map<number, number>();
				for (const claim of gift.claims) {
					const day = Math.floor(claim.at / 86_400_000) * 86_400_000;
					daily.set(day, (daily.get(day) ?? 0) + 1);
				}
				return Response.json({
					gift: {
						code,
						kind: gift.kind,
						days: gift.days,
						maxUses: gift.maxUses,
						validFrom: gift.validFrom,
						validUntil: gift.validUntil,
						createdAt: gift.createdAt,
						uses: gift.claims.length,
						lastClaimAt: gift.claims.at(-1)?.at ?? null
					},
					claims: [...gift.claims].reverse().map((claim) => ({
						uid: claim.uid,
						name: null,
						claimedAt: claim.at
					})),
					daily: [...daily].map(([day, count]) => ({ day, count }))
				});
			}
			if (url.pathname === '/usage/reset' && req.method === 'POST') {
				usage.set(Number(body.uid), []);
				return Response.json({ ok: true });
			}
			if (url.pathname === '/reward/referral' && req.method === 'POST') {
				const key = `${body.uid}:referral10`;
				const granted = !rewards.has(key);
				rewards.add(key);
				return Response.json({ granted });
			}
			if (url.pathname === '/editor-invite/redeem' && req.method === 'POST') {
				const invite = invites.get(String(body.code));
				if (!invite || invite.usedAt || invite.revokedAt || invite.expiresAt < Date.now()) {
					return new Response('unavailable', { status: 409 });
				}
				if (invite.telegramId !== Number(body.telegramId)) {
					return new Response('wrong user', { status: 403 });
				}
				invite.usedAt = Date.now();
				return Response.json({ ok: true });
			}
			if (url.pathname === '/editor-invite/revoke' && req.method === 'POST') {
				const invite = invites.get(String(body.code));
				if (invite) invite.revokedAt = Date.now();
				return Response.json({ ok: true });
			}
			if (url.pathname === '/fwd/links' && req.method === 'POST') {
				if (!body.author || !body.target || !body.title) {
					return new Response('missing fields', { status: 400 });
				}
				const link = {
					id: nextFwdId++,
					author: String(body.author),
					target: String(body.target),
					title: String(body.title),
					createdAt: Date.now()
				};
				fwdLinks.set(link.id, link);
				return Response.json(link, { status: 201 });
			}
			if (url.pathname === '/fwd/links' && req.method === 'GET') {
				const author = url.searchParams.get('author');
				const links = [...fwdLinks.values()]
					.filter((l) => !author || l.author === author)
					.reverse();
				return Response.json({ links });
			}
			if (url.pathname.startsWith('/fwd/links/') && req.method === 'DELETE') {
				const id = Number(url.pathname.split('/').pop());
				return fwdLinks.delete(id)
					? new Response(null, { status: 204 })
					: new Response('not found', { status: 404 });
			}
			if (url.pathname === '/fwd/stats' && req.method === 'GET') {
				const perDay = [{ day: new Date().toISOString().slice(0, 10), clicks: fwdClicks.length }];
				const top = [...fwdLinks.values()]
					.map((l) => ({ ...l, clicks: fwdClicks.filter((c) => c.linkId === l.id).length }))
					.sort((a, b) => b.clicks - a.clicks)
					.slice(0, 10);
				return Response.json({
					links: fwdLinks.size,
					clicks: fwdClicks.length,
					perDay,
					top,
					recent: fwdClicks.slice(0, 20)
				});
			}
			if (url.pathname.startsWith('/s/') && req.method === 'GET') {
				const link = fwdLinks.get(Number(url.pathname.split('/')[2]));
				if (!link) return new Response('not found', { status: 404 });
				fwdClicks.push({ linkId: link.id, address: 'test', at: Date.now() });
				return Response.redirect(
					link.target.includes('://') ? link.target : `https://${link.target}`,
					302
				);
			}
			if (url.pathname === '/ai-keys' && req.method === 'GET') {
				const subject = String(url.searchParams.get('subject') ?? '');
				const keys = [...aiKeys.entries()]
					.filter(([id]) => id.startsWith(`${subject}:`))
					.map(([, row]) => ({
						provider: row.provider,
						hint: row.hint,
						model: row.model,
						createdAt: row.createdAt,
						updatedAt: row.updatedAt,
						lastUsedAt: row.lastUsedAt
					}));
				return Response.json({ keys });
			}
			if (url.pathname === '/ai-keys' && req.method === 'POST') {
				const id = `${body.subject}:${body.provider}`;
				const now = Math.floor(Date.now() / 1000);
				const previous = aiKeys.get(id);
				aiKeys.set(id, {
					provider: String(body.provider),
					key: String(body.key),
					hint: String(body.hint),
					model: String(body.model ?? ''),
					createdAt: previous?.createdAt ?? now,
					updatedAt: now,
					lastUsedAt: previous?.lastUsedAt ?? null
				});
				return Response.json({ ok: true });
			}
			if (url.pathname === '/ai-keys' && req.method === 'DELETE') {
				aiKeys.delete(`${url.searchParams.get('subject')}:${url.searchParams.get('provider')}`);
				return Response.json({ ok: true });
			}
			if (url.pathname === '/ai-key' && req.method === 'GET') {
				const row = aiKeys.get(
					`${url.searchParams.get('subject')}:${url.searchParams.get('provider')}`
				);
				return row
					? Response.json({ key: row.key, hint: row.hint, model: row.model })
					: new Response('not found', { status: 404 });
			}
			if (url.pathname === '/ai-key/used' && req.method === 'POST') {
				const row = aiKeys.get(`${body.subject}:${body.provider}`);
				if (row) row.lastUsedAt = Math.floor(Date.now() / 1000);
				return Response.json({ ok: true });
			}
			return new Response('not found', { status: 404 });
		}
	});
	server = Bun.spawn(['bun', 'run', 'dev', '--', '--port', String(port), '--host', '127.0.0.1'], {
		cwd: process.cwd(),
		env: {
			...process.env,
			TELEGRAM_BOT_TOKEN: BOT_TOKEN,
			API_BASE_URL: dataUrl,
			OPENROUTER_BASE_URL: `http://127.0.0.1:${aiProvider.port}`,
			MN_PRO_DAILY_LIMIT: '2',
			GOOGLE_CLIENT_ID: 'x',
			GOOGLE_CLIENT_SECRET: 'y',
			GOOGLE_REDIRECT_URI: `${origin}/auth/google/callback`,
			GOOGLE_TOKEN_URL: `${dataUrl}/google/token`,
			GOOGLE_USERINFO_URL: `${dataUrl}/google/userinfo`
		},
		stdout: 'ignore',
		stderr: process.env.E2E_VERBOSE ? 'inherit' : 'ignore'
	});
	for (let attempt = 0; attempt < 80; attempt++) {
		// A server that ended will not answer any more.
		if (server.exitCode !== null || server.signalCode !== null) {
			throw new Error(`Dev server ended early: ${server.signalCode ?? server.exitCode}`);
		}
		try {
			if ((await fetch(origin, { signal: AbortSignal.timeout(1000) })).ok) return;
		} catch {
			// not ready
		}
		await Bun.sleep(250);
	}
	throw new Error('Dev server did not become ready');
}, 90_000);

afterAll(() => {
	server?.kill();
	mockApi?.stop();
	aiProvider?.stop(true);
}, 10_000);

describe('usage and quota', () => {
	test('GET /api/usage reports the plan and limit', async () => {
		const anonymous = await (await request('/api/usage')).json();
		expect(anonymous).toMatchObject({
			access: null,
			usage: { used: 0, limit: 0, unlimited: false }
		});
		const pro = await (
			await request('/api/usage', { headers: { cookie: cookie('pro', 5) } })
		).json();
		expect(pro).toMatchObject({ access: { plan: 'pro' }, usage: { limit: 2, unlimited: false } });
	});

	test('Pro opens are counted and denied once the daily limit is reached', async () => {
		const headers = { cookie: cookie('pro', 5) };
		for (let i = 0; i < 2; i++) {
			const result = await (await request('/api/usage', { method: 'POST', headers })).json();
			expect(result).toMatchObject({ allowed: true, used: i + 1, limit: 2 });
		}
		const exhausted = await (await request('/api/usage', { method: 'POST', headers })).json();
		expect(exhausted).toMatchObject({ allowed: false, used: 2, limit: 2 });
	});

	test('Max, editor and admin never consume quota', async () => {
		for (const [plan, uid] of [
			['max', 6],
			['editor', 7],
			['admin', 42]
		] as const) {
			const headers = { cookie: cookie(plan, uid) };
			const before = await (await request('/api/usage', { headers })).json();
			expect(before.usage.unlimited).toBe(true);
			for (let i = 0; i < 3; i++) {
				const taken = await (await request('/api/usage', { method: 'POST', headers })).json();
				expect(taken.allowed).toBe(true);
				expect(taken.unlimited).toBe(true);
			}
		}
	});

	test('unauthenticated POST does not consume usage', async () => {
		const result = await (await request('/api/usage', { method: 'POST' })).json();
		expect(result).toMatchObject({ allowed: false, used: 0, limit: 0 });
	});

	test('opening a metered app spends a Pro use and denies once exhausted', async () => {
		const uid = 515;
		const headers = { cookie: cookie('pro', uid) };
		const first = await request('/viz', { headers, redirect: 'manual' });
		expect(first.status).toBe(200);
		expect(usage.get(uid)).toHaveLength(1);
		const second = await request('/chart', { headers, redirect: 'manual' });
		expect(second.status).toBe(200);
		expect(usage.get(uid)).toHaveLength(2);
		const denied = await request('/geo', { headers, redirect: 'manual' });
		expect(denied.status).toBe(302);
		expect(denied.headers.get('location')).toBe('/profile?limit=1');
		expect(usage.get(uid)).toHaveLength(2);
		const profile = await (await request('/profile?limit=1', { headers })).text();
		expect(profile).toContain('All 2 app opens in the last 24 hours are used.');
	}, 30_000);

	test('a data request for the same open app does not count twice', async () => {
		const uid = 516;
		const auth = cookie('pro', uid);
		const page = await request('/viz', { headers: { cookie: auth } });
		expect(page.status).toBe(200);
		expect(usage.get(uid)).toHaveLength(1);
		const raw = page.headers.get('set-cookie') ?? '';
		const match = /mn-app-open=([^;]+)/.exec(raw);
		expect(match).not.toBeNull();
		const headers = { cookie: `${auth}; mn-app-open=${match![1]}` };
		const refresh = await request('/viz/__data.json?x-sveltekit-invalidated=1', { headers });
		expect(refresh.status).toBe(200);
		expect(usage.get(uid)).toHaveLength(1);
		const next = await request('/chart/__data.json?x-sveltekit-invalidated=1', { headers });
		expect(next.status).toBe(200);
		expect(usage.get(uid)).toHaveLength(2);
		const blocked = await request('/geo/__data.json?x-sveltekit-invalidated=1', {
			headers,
			redirect: 'manual'
		});
		expect(blocked.status).toBe(200);
		expect(await blocked.json()).toMatchObject({
			type: 'redirect',
			location: '/profile?limit=1'
		});
		expect(usage.get(uid)).toHaveLength(2);
	}, 30_000);

	test('public pages inside the apps do not consume quota', async () => {
		const uid = 517;
		const headers = { cookie: cookie('pro', uid) };
		for (const route of ['/socmed/converters']) {
			const response = await request(route, { headers, redirect: 'manual' });
			expect(response.status).toBe(200);
		}
		expect(usage.get(uid) ?? []).toHaveLength(0);
	}, 30_000);

	test('Max, editor and admin opens are never counted or blocked', async () => {
		for (const [plan, uid] of [
			['max', 520],
			['editor', 521],
			['admin', 42]
		] as const) {
			const headers = { cookie: cookie(plan, uid) };
			for (const route of ['/viz', '/chart', '/geo']) {
				const response = await request(route, { headers, redirect: 'manual' });
				expect(response.status).toBe(200);
			}
			expect(usage.get(uid) ?? []).toHaveLength(0);
		}
	}, 30_000);
});

describe('Telegram WebApp login', () => {
	test('a valid Mini App launch creates a signed session', async () => {
		const response = await json('/api/telegram/webapp', 'POST', { initData: signedInitData(777) });
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ ok: true, uid: 777, admin: false });
		expect(response.headers.get('set-cookie')).toContain('mn-session=');
	});

	test('an admin launch also gets an admin pass', async () => {
		const response = await json('/api/telegram/webapp', 'POST', { initData: signedInitData(42) });
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ admin: true });
		expect(response.headers.get('set-cookie')).toContain('mn-access=');
	});

	test('/api/me reports the WebApp session', async () => {
		const response = await request('/api/me', {
			headers: { cookie: sessionCookie(777, 'tester') }
		});
		expect(await response.json()).toMatchObject({
			user: { sub: '777', name: 'tester', provider: 'telegram' }
		});
	});

	test('the profile shows the invite link and logout for a signed-in user', async () => {
		const response = await request('/profile', {
			headers: { cookie: sessionCookie(777, 'tester') }
		});
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('/invite/');
		expect(html).toContain('Copy link');
		expect(html).toContain('Log out');
		// The sign-in id is shown blurred until tapped.
		expect(html).toContain('Telegram user ID');
		expect(html).toContain('aria-pressed="false"');
	});

	test('the pricing page shows both plans with Stars prices and bot links', async () => {
		const response = await request('/pricing');
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('200 / per 30 days');
		expect(html).toContain('900 / per 30 days');
		expect(html).toContain('tg-star');
		expect(html).toContain('t.me/MilitaerBot?start=buy_pro');
		expect(html).toContain('t.me/MilitaerBot?start=buy_max');
	});

	test('a bot activation link sets the paid cookie', async () => {
		const payload = Buffer.from(
			JSON.stringify({ uid: 777, plan: 'pro', exp: Date.now() + 3_600_000 })
		).toString('base64url');
		const signature = createHmac('sha256', BOT_TOKEN).update(payload).digest('base64url');
		const response = await request(`/stars/activate?token=${payload}.${signature}`, {
			redirect: 'manual'
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('/profile?paid=1');
		expect(response.headers.get('set-cookie')).toContain('mn-access=');

		const bad = await request('/stars/activate?token=bad.token', { redirect: 'manual' });
		expect(bad.status).toBe(400);

		// A validly signed admin pass (an MCP token) is not an activation link.
		const admin = Buffer.from(
			JSON.stringify({ uid: 777, plan: 'admin', exp: Date.now() + 3_600_000, src: 'role' })
		).toString('base64url');
		const adminSignature = createHmac('sha256', BOT_TOKEN).update(admin).digest('base64url');
		const refused = await request(`/stars/activate?token=${admin}.${adminSignature}`, {
			redirect: 'manual'
		});
		expect(refused.status).toBe(400);
		expect(refused.headers.get('set-cookie') ?? '').not.toContain('mn-access=');
	});

	test('/auth/logout clears the session', async () => {
		const response = await request('/auth/logout', {
			redirect: 'manual',
			headers: { cookie: sessionCookie(777) }
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('set-cookie')).toContain('mn-session=;');
	});
});

describe('editor invites', () => {
	let code = '';
	const adminCookie = cookie('admin', 42);

	test('an admin creates an invite bound to a Telegram id', async () => {
		const response = await json(
			'/api/admin/editor-invites',
			'POST',
			{ telegramId: 900, days: 7, username: 'Ada' },
			{
				cookie: adminCookie
			}
		);
		expect(response.status).toBe(200);
		const data = await response.json();
		code = data.invite.code;
		expect(code).toMatch(/^[A-Za-z0-9_-]{12,}$/);
		expect(data.invite.url).toContain(`/invite/${code}`);
		expect(data.invite.telegramId).toBe(900);
		expect(data.invite.username).toBe('Ada');
	});

	test('the invite greets the named user on the page and in its OG tags', async () => {
		const html = await (await request(`/invite/${code}`)).text();
		expect(html).toContain('Hello, Ada!');
		expect(html).toContain('og:title" content="Hello, Ada!"');
	});

	test('only admins can list or create invites', async () => {
		expect(
			(await request('/api/admin/editor-invites', { headers: { cookie: cookie('editor', 7) } }))
				.status
		).toBe(403);
		const bad = await json(
			'/api/admin/editor-invites',
			'POST',
			{ telegramId: 0 },
			{ cookie: adminCookie }
		);
		expect(bad.status).toBe(400);
	});

	test('the invite page refuses a different Telegram user', async () => {
		const response = await request(`/invite/${code}`, {
			headers: { cookie: sessionCookie(888, 'wrong') }
		});
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('bound to a different Telegram');
	});

	test('the bound user redeems a one-time invite and gets editor access', async () => {
		const response = await formPost(`/invite/${code}`, sessionCookie(900, 'editor'));
		const result = await response.json();
		// The page welcomes first and then opens the profile (no redirect).
		expect(result).toMatchObject({ type: 'success' });
		expect(JSON.stringify(result)).toContain('welcome');
		expect(response.headers.get('set-cookie')).toContain('mn-access=');
	});

	test('a redeemed invite grants editor access on another device', async () => {
		const response = await request('/api/me', { headers: { cookie: sessionCookie(900) } });
		expect(response.status).toBe(200);
		expect((await response.json()).role).toBe('editor');
	});

	test('revoking a redeemed invite ends editor access', async () => {
		const created = await json(
			'/api/admin/editor-invites',
			'POST',
			{ telegramId: 902, days: 7 },
			{ cookie: adminCookie }
		);
		const nextCode = (await created.json()).invite.code as string;
		const redeemed = await formPost(`/invite/${nextCode}`, sessionCookie(902));
		expect((await redeemed.json()).type).toBe('success');
		await json('/api/admin/editor-invites', 'DELETE', { code: nextCode }, { cookie: adminCookie });
		const me = await request('/api/me', { headers: { cookie: sessionCookie(902) } });
		expect((await me.json()).role).toBe('free');
	});

	test('a used invite cannot be redeemed again', async () => {
		const response = await formPost(`/invite/${code}`, sessionCookie(900, 'editor'));
		const result = await response.json();
		expect(result).toMatchObject({ type: 'failure', status: 409 });
	});

	test('revoked invites cannot be redeemed', async () => {
		const created = await json(
			'/api/admin/editor-invites',
			'POST',
			{ telegramId: 901 },
			{
				cookie: adminCookie
			}
		);
		const nextCode = (await created.json()).invite.code as string;
		expect(
			(
				await json(
					'/api/admin/editor-invites',
					'DELETE',
					{ code: nextCode },
					{ cookie: adminCookie }
				)
			).status
		).toBe(200);
		const redeemed = await formPost(`/invite/${nextCode}`, sessionCookie(901));
		const result = await redeemed.json();
		expect(result).toMatchObject({ type: 'failure', status: 409 });
	});
});

describe('admin console', () => {
	const admin = cookie('admin', 42);
	const action = (path: string, fields: Record<string, string>, cookieValue = admin) =>
		request(path, {
			method: 'POST',
			redirect: 'manual',
			headers: {
				'content-type': 'application/x-www-form-urlencoded',
				accept: 'application/json',
				origin,
				cookie: cookieValue
			},
			body: new URLSearchParams(fields).toString()
		});

	test('the overview loads each section on its own', async () => {
		const response = await request('/admin', { headers: { cookie: admin } });
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		const html = await response.text();
		// Roles and telemetry answer; the fake API has no health endpoints.
		expect(html).toContain('Admins');
		expect(html).toContain('Events per day');
		expect(html).toContain('This section is unavailable right now.');
		expect(html).toContain('GET /gateway/status: HTTP 404');
	});

	test('an admin grants and removes a role with clear feedback', async () => {
		const granted = await action('/admin/access?/grantRole', {
			provider: 'telegram',
			value: '9001',
			role: 'editor'
		});
		const result = await granted.json();
		expect(result).toMatchObject({ type: 'success' });
		expect(result.data).toContain('adminRolesGranted');
		expect(roles.get('tg:9001')).toBe('editor');

		const page = await (await request('/admin/access', { headers: { cookie: admin } })).text();
		expect(page).toContain('tg:9001');

		const revoked = await action('/admin/access?/revokeRole', { subject: 'tg:9001' });
		expect(await revoked.json()).toMatchObject({ type: 'success' });
		expect(roles.has('tg:9001')).toBe(false);
	});

	test('invalid input is rejected with a message, not saved', async () => {
		const response = await action('/admin/access?/grantRole', {
			provider: 'telegram',
			value: 'abc',
			role: 'admin'
		});
		const result = await response.json();
		expect(result).toMatchObject({ type: 'failure', status: 400 });
		expect(result.data).toContain('adminRolesInvalidTelegram');
		expect(roles.has('tg:abc')).toBe(false);
	});

	test('actions are admin-only even without the page load', async () => {
		const response = await action(
			'/admin/access?/grantRole',
			{ provider: 'telegram', value: '7', role: 'admin' },
			cookie('editor', 7)
		);
		expect([403, 200]).toContain(response.status);
		const text = await response.text();
		expect(text).not.toContain('"success"');
		expect(roles.get('tg:7')).toBeUndefined();
	});

	test('an admin creates gift codes, generated or custom', async () => {
		const generated = await action('/admin/gifts?/create', { kind: 'pro', days: '10', code: '' });
		const result = await generated.json();
		expect(result).toMatchObject({ type: 'success' });
		expect(result.data).toContain('/gift/');
		const custom = await action('/admin/gifts?/create', { kind: 'max', code: 'ADMIN-TEST-1' });
		expect(await custom.json()).toMatchObject({ type: 'success' });
		expect(gifts.get('ADMIN-TEST-1')).toMatchObject({ kind: 'max', days: 30, maxUses: 1 });
		// A code that exists keeps its terms: the backend would give it new ones.
		const again = await action('/admin/gifts?/create', { kind: 'pro', code: 'ADMIN-TEST-1' });
		const refused = await again.json();
		expect(refused).toMatchObject({ type: 'failure', status: 409 });
		expect(refused.data).toContain('adminGiftsTaken');
		expect(gifts.get('ADMIN-TEST-1')).toMatchObject({ kind: 'max' });
		// Without a clear answer whether it exists, nothing is created either.
		const unclear = await action('/admin/gifts?/create', { kind: 'pro', code: 'LOOKUP-DOWN' });
		expect(await unclear.json()).toMatchObject({ type: 'failure', status: 502 });
		expect(gifts.has('LOOKUP-DOWN')).toBe(false);
		const invalid = await action('/admin/gifts?/create', { kind: 'gold' });
		expect(await invalid.json()).toMatchObject({ type: 'failure', status: 400 });
	});

	test('the usage page accepts a time range', async () => {
		const html = await (
			await request('/admin/usage?days=7', { headers: { cookie: admin } })
		).text();
		expect(html).toContain('7 days');
		expect(html).toContain('Recent events');
		// The summary sections: key events, per-day users and the busiest accounts.
		expect(html).toContain('Key events');
		expect(html).toContain('Active users per day');
		expect(html).toContain('Most active users');
	});
});

describe('telemetry', () => {
	test('app opens and brand renders are recorded and visible to admins', async () => {
		await request('/viz', { headers: { cookie: cookie('pro', 508) } });
		await json(
			'/api/brand/render',
			'POST',
			{ line1: 'TEST', line2: 'NEWS' },
			{
				cookie: cookie('max', 6)
			}
		);
		const response = await request('/api/admin/telemetry?days=7', {
			headers: { cookie: cookie('admin', 42) }
		});
		expect(response.status).toBe(200);
		const body = await response.json();
		const kinds = new Map<string, number>(body.byKind);
		expect(kinds.get('app_open')).toBeGreaterThan(0);
		expect(kinds.get('brand_render')).toBeGreaterThan(0);
		expect(body.recent.some((event: any) => event.kind === 'brand_render')).toBe(true);
	}, 30_000);

	test('telemetry stays hidden from editors and Max users', async () => {
		for (const pass of [cookie('editor', 7), cookie('max', 6), cookie('pro', 5)]) {
			const response = await request('/api/admin/telemetry', { headers: { cookie: pass } });
			expect(response.status).toBe(403);
		}
	});

	test('a redeemed gift code is recorded', async () => {
		// A fresh code in the fake backend, so no earlier test has redeemed it.
		gifts.set('TELEMETRY-GIFT', {
			kind: 'pro',
			days: 3,
			maxUses: 1,
			validFrom: null,
			validUntil: null,
			createdAt: Date.now(),
			claims: []
		});
		const redeemed = await (
			await json('/api/gift', 'POST', { code: 'TELEMETRY-GIFT' }, { cookie: sessionCookie(77) })
		).json();
		expect(redeemed).toMatchObject({ kind: 'pro', days: 3 });
		const body = await (
			await request('/api/admin/telemetry?days=1', { headers: { cookie: cookie('admin', 42) } })
		).json();
		const kinds = new Map<string, number>(body.byKind);
		expect(kinds.get('gift_redeem')).toBeGreaterThan(0);
	});
});

describe('header viewer', () => {
	/** Only the header, not page content that may link to the same pages. */
	const headerOf = (html: string) => html.slice(html.indexOf('<header'), html.indexOf('</header>'));

	test('the server renders the sign-in state from the hook, not after load', async () => {
		// A page rendered on demand carries the viewer in its first HTML answer.
		const signedIn = headerOf(
			await (await request('/settings', { headers: { cookie: sessionCookie(401) } })).text()
		);
		expect(signedIn).toContain('href="/profile"');
		expect(signedIn).not.toContain('href="/login"');
		const anonymous = headerOf(await (await request('/settings')).text());
		expect(anonymous).toContain('href="/login"');
		expect(anonymous).not.toContain('href="/profile"');
	});
});

describe('role changes', () => {
	test('a revoked admin pass loses its rights at the next check', async () => {
		// The role store holds nothing for this id: the old admin pass is stale.
		const response = await request('/api/me', { headers: { cookie: cookie('admin', 301) } });
		expect(await response.json()).toMatchObject({ role: 'free', rights: [] });
		expect(response.headers.get('set-cookie')).toContain('mn-access=;');
	});

	test('a granted role takes effect without a new login', async () => {
		roles.set('tg:302', 'editor');
		const response = await request('/api/me', { headers: { cookie: sessionCookie(302) } });
		const body = await response.json();
		expect(body.role).toBe('editor');
		expect(body.rights).toContain('brand');
		expect(body.rights).not.toContain('admin');
		expect(response.headers.get('set-cookie')).toContain('mn-access=');
	});

	test('a purchased pass survives without any stored role', async () => {
		const response = await request('/api/me', { headers: { cookie: cookie('max', 303) } });
		expect(await response.json()).toMatchObject({ role: 'max' });
		// The session may be renewed (sliding expiry), but the purchased pass is untouched.
		expect(response.headers.get('set-cookie') ?? '').not.toContain('mn-access');
	});
});

describe('referrals', () => {
	test('a signed-in visitor without a pass is counted as invited', async () => {
		const visitor = sessionCookie(555, 'visitor');
		const visit = await request('/invite/11', { headers: { cookie: visitor }, redirect: 'manual' });
		expect(visit.status).toBe(302);
		expect(visit.headers.get('location')).toBe('/profile');
		const body = await (
			await request('/api/referrals', { headers: { cookie: cookie('pro', 11) } })
		).json();
		expect(body.stats.invited).toBeGreaterThan(0);
	});

	test('an anonymous visitor is not counted', async () => {
		const before = await (
			await request('/api/referrals', { headers: { cookie: cookie('pro', 11) } })
		).json();
		await request('/invite/11');
		const after = await (
			await request('/api/referrals', { headers: { cookie: cookie('pro', 11) } })
		).json();
		expect(after.stats.invited).toBe(before.stats.invited);
	});

	test('old /invite?ref links redirect to the path form', async () => {
		const response = await request('/invite?ref=11', { redirect: 'manual' });
		expect(response.status).toBe(307);
		expect(response.headers.get('location')).toBe('/invite/11');
	});

	test('invite and stats round-trip through the data API', async () => {
		const referrerPass = cookie('pro', 11);
		const visitorPass = cookie('pro', 99);
		expect(
			(await json('/api/referrals', 'POST', { ref: 11 }, { cookie: visitorPass })).status
		).toBe(200);
		const body = await (
			await request('/api/referrals', { headers: { cookie: referrerPass } })
		).json();
		expect(body.stats.invited).toBeGreaterThan(0);
	});
});

describe('account deletion', () => {
	test('the signed-in account is deleted and both cookies cleared', async () => {
		const response = await fetch(`${origin}/api/account`, {
			method: 'DELETE',
			headers: { cookie: sessionCookie(701) }
		});
		expect(response.status).toBe(200);
		const headers = response.headers.getSetCookie?.() ?? [];
		const joined = (headers.length ? headers : [response.headers.get('set-cookie') ?? '']).join(
			'\n'
		);
		expect(joined).toContain('mn-session=');
		expect(joined).toContain('mn-access=');
		// Cleared, not refreshed: empty value or an expiry in the past.
		expect(joined).toMatch(
			/mn-session=(;|[^\n]*Max-Age=0)|mn-session=(;|[^\n]*Expires=Thu, 01 Jan 1970)/
		);
	});

	test('signed-out requests are refused', async () => {
		const response = await fetch(`${origin}/api/account`, { method: 'DELETE' });
		expect(response.status).toBe(401);
	});
});

describe('gift codes', () => {
	test('a signed-in user redeems a Pro gift once', async () => {
		await fetch(`${dataUrl}/gift/create`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: 'GIFT-PRO-7', kind: 'pro', days: 7 })
		});
		const redeemed = await json(
			'/api/gift',
			'POST',
			{ code: 'GIFT-PRO-7' },
			{
				cookie: sessionCookie(601, 'giftuser')
			}
		);
		expect(redeemed.status).toBe(200);
		expect(await redeemed.json()).toMatchObject({ kind: 'pro', days: 7 });
		expect(redeemed.headers.get('set-cookie')).toContain('mn-access=');

		const again = await json(
			'/api/gift',
			'POST',
			{ code: 'GIFT-PRO-7' },
			{
				cookie: sessionCookie(601, 'giftuser')
			}
		);
		expect(again.status).toBe(409);
	});

	test('a reset gift clears the daily usage', async () => {
		await fetch(`${dataUrl}/gift/create`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: 'GIFT-RESET', kind: 'reset', days: 1 })
		});
		const response = await json(
			'/api/gift',
			'POST',
			{ code: 'GIFT-RESET' },
			{
				cookie: sessionCookie(602, 'resetuser')
			}
		);
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ kind: 'reset' });
	});

	test('a Pro gift keeps Max running and adds its days', async () => {
		await fetch(`${dataUrl}/gift/create`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: 'GIFT-MAX-7', kind: 'pro', days: 7 })
		});
		const response = await json(
			'/api/gift',
			'POST',
			{ code: 'GIFT-MAX-7' },
			{ cookie: cookie('max', 604) }
		);
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body).toMatchObject({ kind: 'pro', plan: 'max', days: 7 });
		expect(body.exp).toBeGreaterThan(Date.now() + 7 * 86_400_000);
	});

	test('a Google account redeems a gift and the pass stays on the account', async () => {
		await fetch(`${dataUrl}/gift/create`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: 'GIFT-GOOGLE', kind: 'pro', days: 3 })
		});
		const google = googleSessionCookie('google-gift-1');
		const response = await json('/api/gift', 'POST', { code: 'GIFT-GOOGLE' }, { cookie: google });
		expect(response.status).toBe(200);
		const pair = /mn-access=[^;]+/.exec(response.headers.get('set-cookie') ?? '')?.[0];
		expect(pair).toBeTruthy();
		const me = await (
			await request('/api/me', { headers: { cookie: `${google}; ${pair}` } })
		).json();
		expect(me.role).toBe('pro');
		expect(me.rights).toContain('apps');
		expect(me.expires).toBeGreaterThan(Date.now() + 2 * 86_400_000);
	});

	test('the gift page asks signed-out visitors to sign in and names the account', async () => {
		const anonymous = await (await request('/gift/GIFT-PRO-7')).text();
		expect(anonymous).toContain('Sign in here');
		expect(anonymous).toContain('/login?next=%2Fgift%2FGIFT-PRO-7');
		const signedIn = await (
			await request('/gift/GIFT-PRO-7', { headers: { cookie: sessionCookie(605, 'giftpage') } })
		).text();
		expect(signedIn).toContain('It goes to');
		expect(signedIn).toContain('giftpage');
		expect(signedIn).toContain('Open the gift');
	});

	test('anonymous users cannot redeem', async () => {
		const response = await json('/api/gift', 'POST', { code: 'GIFT-PRO-7' });
		expect(response.status).toBe(401);
	});

	// Runs last in this group: it uses up the failed attempts of the test address.
	test('guessing codes is slowed down after ten misses', async () => {
		const statuses: number[] = [];
		for (let i = 0; i < 11; i++) {
			const response = await json(
				'/api/gift',
				'POST',
				{ code: `GUESS-${i}` },
				{ cookie: sessionCookie(603, 'guesser') }
			);
			statuses.push(response.status);
		}
		// Earlier tests in this group may already have used one miss of the address.
		expect(statuses.slice(0, 8).every((status) => status === 409)).toBe(true);
		expect(statuses[10]).toBe(429);
	});
});

describe('referral reward', () => {
	test('ten converted invites grant one week of Pro once', async () => {
		referrals.set(600, { invited: 10, converted: 10 });
		const response = await request('/profile', {
			headers: { cookie: sessionCookie(600, 'inviter') }
		});
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('week of Pro');
		expect(response.headers.get('set-cookie')).toContain('mn-access=');

		const again = await request('/profile', {
			headers: { cookie: sessionCookie(600, 'inviter') }
		});
		expect(await again.text()).not.toContain('week of Pro');
	});
});

describe('fwd URL shortener', () => {
	/** Run a fwd form action the way `use:enhance` does and return the parsed result. */
	const action = async (name: string, fields: Record<string, string>, uid = 42) => {
		const response = await request(`/litfass?/${name}`, {
			method: 'POST',
			headers: {
				'content-type': 'application/x-www-form-urlencoded',
				'x-sveltekit-action': 'true',
				origin,
				cookie: cookie('pro', uid)
			},
			body: new URLSearchParams(fields).toString()
		});
		return (await response.json()) as { type: string; status: number; data: string };
	};

	test('the page streams the own links and team stats', async () => {
		fwdLinks.set(900, {
			id: 900,
			author: '42',
			target: 'https://example.com/streamed',
			title: 'Streamed link',
			createdAt: Date.now()
		});
		const response = await request('/litfass', { headers: { cookie: cookie('pro', 42) } });
		expect(response.status).toBe(200);
		const html = await response.text();
		// The short links live in a tab, so the page carries the streamed link
		// data rather than the rendered manager.
		expect(html).toContain('Streamed link');
		fwdLinks.delete(900);
	}, 30_000);

	test('links made through MCP with the same pass are listed and deletable', async () => {
		const viaMcp = {
			id: 903,
			author: 'mcp:42',
			target: 'https://c.com',
			title: 'Via MCP',
			createdAt: 3
		};
		const otherPass = {
			id: 904,
			author: 'mcp:77',
			target: 'https://d.com',
			title: 'Other pass',
			createdAt: 4
		};
		fwdLinks.set(viaMcp.id, viaMcp);
		fwdLinks.set(otherPass.id, otherPass);
		const html = await (
			await request('/litfass', { headers: { cookie: cookie('pro', 42) } })
		).text();
		expect(html).toContain('Via MCP');
		// The team statistics on the page list every link, so ownership shows in what may be deleted.
		const refused = await action('delete', { id: String(otherPass.id) });
		expect(refused.status).toBe(403);
		const removed = await action('delete', { id: String(viaMcp.id) });
		expect(removed.type).toBe('success');
		expect(fwdLinks.has(viaMcp.id)).toBe(false);
		fwdLinks.delete(otherPass.id);
	}, 30_000);

	test('create accepts a bare domain and fills a missing title', async () => {
		const result = await action('create', { target: 'example.org/report/1', title: '' });
		expect(result.type).toBe('success');
		expect(result.data).toContain('https://example.org/report/1');
		expect(result.data).toContain('example.org/report');
		const created = [...fwdLinks.values()].find((l) => l.target === 'https://example.org/report/1');
		expect(created?.author).toBe('42');
		expect(created?.title).toBe('example.org/report');
	}, 30_000);

	test('create rejects unsafe targets and keeps the input', async () => {
		const result = await action('create', { target: 'javascript:alert(1)', title: 'x' });
		expect(result.type).toBe('failure');
		expect(result.status).toBe(400);
		expect(result.data).toContain('fwdInvalidUrl');
		expect(result.data).toContain('javascript:alert(1)');
	}, 30_000);

	test('delete only removes your own links', async () => {
		const foreign = {
			id: 901,
			author: '77',
			target: 'https://a.com',
			title: 'Theirs',
			createdAt: 1
		};
		fwdLinks.set(foreign.id, foreign);
		const refused = await action('delete', { id: String(foreign.id) });
		expect(refused.type).toBe('failure');
		expect(refused.status).toBe(403);
		expect(fwdLinks.has(foreign.id)).toBe(true);

		const own = { id: 902, author: '42', target: 'https://b.com', title: 'Mine', createdAt: 2 };
		fwdLinks.set(own.id, own);
		const removed = await action('delete', { id: String(own.id) });
		expect(removed.type).toBe('success');
		expect(fwdLinks.has(own.id)).toBe(false);
		fwdLinks.delete(foreign.id);
	}, 30_000);

	test('creates, lists, clicks and deletes a short link', async () => {
		// Start from an empty store; earlier tests leave links behind.
		fwdLinks.clear();
		fwdClicks.length = 0;
		const created = await fetch(`${dataUrl}/fwd/links`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ author: 'tg:42', target: 'example.com/article', title: 'Article' })
		});
		expect(created.status).toBe(201);
		const link = (await created.json()) as { id: number };
		expect(link.id).toBeGreaterThan(0);

		const listed = await fetch(`${dataUrl}/fwd/links?author=tg%3A42`);
		expect(listed.status).toBe(200);
		expect(((await listed.json()) as { links: unknown[] }).links).toHaveLength(1);

		const redirected = await fetch(`${dataUrl}/s/${link.id}`, { redirect: 'manual' });
		expect(redirected.status).toBe(302);
		expect(redirected.headers.get('location')).toBe('https://example.com/article');

		const stats = await fetch(`${dataUrl}/fwd/stats`);
		expect(await stats.json()).toMatchObject({ links: 1, clicks: 1 });

		const removed = await fetch(`${dataUrl}/fwd/links/${link.id}`, { method: 'DELETE' });
		expect(removed.status).toBe(204);
	});
});

describe('admin users', () => {
	test('an admin lists users and opens one', async () => {
		const list = await request('/admin/users', { headers: { cookie: cookie('admin', 42) } });
		expect(list.status).toBe(200);
		// Marking the words of a search leaves comments between the parts of a name.
		const listHtml = (await list.text()).replace(/<!--.*?-->/g, '');
		expect(listHtml).toContain('Ada');
		expect(listHtml).toContain('@ada_admin');
		expect(listHtml).toContain('href="/admin/users/31337"');

		const detail = await request('/admin/users/31337', {
			headers: { cookie: cookie('admin', 42) }
		});
		expect(detail.status).toBe(200);
		const html = await detail.text();
		expect(html).toContain('ada@example.org');
		expect(html).toContain('First name');
		expect(html).toContain('@ada_admin');
		expect(html).toContain('ADA30');
		expect(html).toContain('In effect until');
		expect(html).toContain('Active');
		expect(html).toContain('app_open');
	});

	test('the MCP token is handed out on demand, only to Max and above', async () => {
		expect((await request('/api/mcp-token')).status).toBe(401);
		expect(
			(await request('/api/mcp-token', { headers: { cookie: cookie('pro', 7) } })).status
		).toBe(403);

		const response = await request('/api/mcp-token', {
			headers: { cookie: cookie('max', 8) }
		});
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		const body = (await response.json()) as { token?: string };
		expect(body.token?.split('.')).toHaveLength(2);
	});

	test('collector accounts, crawl runs and sources are listed for admins', async () => {
		const response = await request('/admin/collectors', {
			headers: { cookie: cookie('admin', 42) }
		});
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		const html = await response.text();
		expect(html).toContain('Collector One');
		expect(html).toContain('@collector_one');
		expect(html).toContain('Premium');
		expect(html).toContain('485 of 1,000');
		expect(html).toContain('hidden_channel');
		expect(html).toContain('FloodWait 30');
		expect(html).toContain('Never reported');
		expect(html).toContain('5 min 00 s');
		expect(html).toContain('@source_one');
		expect(html).toMatch(/href="\/admin\/collectors"[^>]*aria-current="page"/);

		const editor = await request('/admin/collectors', { headers: { cookie: cookie('editor', 7) } });
		expect(editor.status).toBe(403);
	});

	test('an admin moves sources in bulk and per row', async () => {
		const post = (action: string, fields: [string, string][], cookieValue = cookie('admin', 42)) =>
			request(`/admin/collectors?/${action}`, {
				method: 'POST',
				redirect: 'manual',
				headers: {
					'content-type': 'application/x-www-form-urlencoded',
					accept: 'application/json',
					origin,
					cookie: cookieValue
				},
				body: new URLSearchParams(fields).toString()
			});

		const bulk = await post('assign', [
			['channel', '-1001'],
			['channel', '-1002'],
			['apiId', '222']
		]);
		const bulkResult = await bulk.json();
		expect(bulkResult).toMatchObject({ type: 'success' });
		expect(bulkResult.data).toContain('adminCollectorsMoved');
		expect(collectorSources.get(-1001)?.apiId).toBe(222);
		expect(collectorSources.get(-1002)?.apiId).toBe(222);

		const row = await post('move', [
			['to--1001', '111'],
			['to--1002', '222'],
			['move', '-1001']
		]);
		expect(await row.json()).toMatchObject({ type: 'success' });
		expect(collectorSources.get(-1001)?.apiId).toBe(111);
		expect(collectorSources.get(-1002)?.apiId).toBe(222);

		const unknown = await post('assign', [
			['channel', '-1001'],
			['apiId', '999']
		]);
		const unknownResult = await unknown.json();
		expect(unknownResult).toMatchObject({ type: 'failure', status: 502 });
		expect(unknownResult.data).toContain('adminCollectorsMoveFailed');
		expect(collectorSources.get(-1001)?.apiId).toBe(111);

		const empty = await post('assign', [['apiId', '111']]);
		expect(await empty.json()).toMatchObject({ type: 'failure', status: 400 });

		const editor = await post(
			'assign',
			[
				['channel', '-1001'],
				['apiId', '222']
			],
			cookie('editor', 7)
		);
		expect(await editor.text()).not.toContain('"success"');
		expect(collectorSources.get(-1001)?.apiId).toBe(111);
	});

	test('other roles and bad ids are refused', async () => {
		const editor = await request('/admin/users/31337', {
			headers: { cookie: cookie('editor', 7) }
		});
		expect(editor.status).toBe(403);
		const bad = await request('/admin/users/abc', { headers: { cookie: cookie('admin', 42) } });
		expect(bad.status).toBe(404);
	});
});

describe('web login and logout', () => {
	test('the Google login flow exchanges the code and sets a session', async () => {
		const start = await request('/auth/google?next=%2Fgeo', { redirect: 'manual' });
		expect(start.status).toBe(302);
		const authUrl = new URL(start.headers.get('location') ?? '');
		expect(authUrl.origin).toBe('https://accounts.google.com');
		const state = authUrl.searchParams.get('state');
		expect(state).toBeTruthy();
		const cookies = start.headers
			.getSetCookie()
			.map((line) => line.split(';')[0])
			.join('; ');
		const callback = await request(
			`/auth/google/callback?code=google-code&state=${encodeURIComponent(state ?? '')}`,
			{ headers: { cookie: cookies }, redirect: 'manual' }
		);
		expect(callback.status).toBe(302);
		expect(callback.headers.get('location')).toBe('/geo');
		expect(callback.headers.get('set-cookie')).toContain('mn-session=');
	});

	test('the Google callback refuses a wrong state', async () => {
		const response = await request('/auth/google/callback?code=google-code&state=wrong', {
			redirect: 'manual'
		});
		expect(response.headers.get('location')).toMatch(/^\/login\?error=state/);
	});

	test('a signed-in session reaches /api/me with role and rights', async () => {
		const response = await request('/api/me', { headers: { cookie: cookie('pro', 401) } });
		const body = await response.json();
		expect(body.user).toMatchObject({ sub: '401', provider: 'telegram' });
		expect(body.role).toBe('pro');
		expect(body.rights).toContain('apps');
		expect(body.rights).not.toContain('brand');
	});

	test('the pass alone is not a login', async () => {
		const passOnly = cookie('admin', 402).split('; ')[1];
		const response = await request('/api/me', { headers: { cookie: passOnly } });
		expect((await response.json()).user).toBeNull();
		expect(response.headers.get('set-cookie')).toContain('mn-access=;');
	});

	test('a tampered session is refused', async () => {
		const [name, value] = sessionCookie(403).split('=');
		const response = await request('/api/me', {
			headers: { cookie: `${name}=${value.slice(0, -4)}abcd` }
		});
		expect((await response.json()).user).toBeNull();
	});

	test('an expired session is refused and cleared', async () => {
		const response = await request('/api/me', { headers: { cookie: agedSession(404, -1000) } });
		expect((await response.json()).user).toBeNull();
		expect(response.headers.get('set-cookie')).toContain('mn-session=;');
	});

	test('logout clears the session and the pass', async () => {
		const response = await request('/auth/logout', {
			headers: { cookie: cookie('max', 405) },
			redirect: 'manual'
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('/');
		const headers = response.headers.getSetCookie?.() ?? [];
		const joined = (headers.length ? headers : [response.headers.get('set-cookie') ?? '']).join(
			'\n'
		);
		expect(joined).toContain('mn-session=');
		expect(joined).toContain('mn-access=');
	});

	test('a session with less than half its life left is renewed, a fresh one is not', async () => {
		const near = await request('/api/me', { headers: { cookie: agedSession(406, 3_600_000) } });
		expect(near.headers.get('set-cookie')).toContain('mn-session=');
		const fresh = await request('/api/me', {
			headers: { cookie: agedSession(407, 29 * 86_400_000) }
		});
		expect(fresh.headers.get('set-cookie') ?? '').not.toContain('mn-session=');
	});
});

describe('telegram login', () => {
	test('the WebApp launch data signs a user in', async () => {
		const initData = signInit({
			auth_date: String(Math.floor(Date.now() / 1000)),
			user: JSON.stringify({ id: 501, first_name: 'Tester', username: 'tester' })
		});
		const response = await json('/api/telegram/webapp', 'POST', { initData });
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ ok: true, uid: 501 });
		expect(response.headers.get('set-cookie')).toContain('mn-session=');
		// The display identity is stored under the same uid the admin overview lists.
		expect(profiles.get('501')).toEqual({ firstName: 'Tester', username: 'tester' });
	});

	test('tampered launch data is refused', async () => {
		const params = new URLSearchParams(
			signInit({
				auth_date: String(Math.floor(Date.now() / 1000)),
				user: JSON.stringify({ id: 502 })
			})
		);
		params.set('user', JSON.stringify({ id: 999 }));
		expect(
			(await json('/api/telegram/webapp', 'POST', { initData: params.toString() })).status
		).toBe(401);
	});

	test('missing launch data is refused', async () => {
		expect((await json('/api/telegram/webapp', 'POST', {})).status).toBe(401);
	});

	test('the browser login link signs in and returns to the stored next path', async () => {
		const query = signWidget({ id: '601', first_name: 'Ana' });
		const response = await request(`/auth/telegram/callback?${query}`, {
			headers: { cookie: 'mn-next=%2Fnewsmix' },
			redirect: 'manual'
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('/newsmix');
		expect(response.headers.get('set-cookie')).toContain('mn-session=');
	});

	test('an off-site next path is ignored', async () => {
		const query = signWidget({ id: '602' });
		const response = await request(`/auth/telegram/callback?${query}`, {
			headers: { cookie: 'mn-next=https%3A%2F%2Fevil.example' },
			redirect: 'manual'
		});
		expect(response.headers.get('location')).toBe('/');
	});

	test('a tampered payload falls back to the login page', async () => {
		const params = new URLSearchParams(signWidget({ id: '603' }));
		params.set('username', 'someone_else');
		const response = await request(`/auth/telegram/callback?${params}`, { redirect: 'manual' });
		expect(response.headers.get('location')).toMatch(/^\/login\?error=telegram/);
	});

	test('a stale payload is refused', async () => {
		const query = signWidget({
			id: '604',
			auth_date: String(Math.floor(Date.now() / 1000) - 2 * 86_400)
		});
		const response = await request(`/auth/telegram/callback?${query}`, { redirect: 'manual' });
		expect(response.headers.get('location')).toMatch(/^\/login\?error=telegram/);
	});

	test('a payload without any fields is refused', async () => {
		const response = await request('/auth/telegram/callback', { redirect: 'manual' });
		expect(response.headers.get('location')).toMatch(/^\/login\?error=telegram/);
	});
});

describe('role matrix', () => {
	test('anonymous visitors are sent to the login for gated pages', async () => {
		for (const path of ['/newsmix', '/viz', '/geo', '/chart', '/socmed', '/admin']) {
			const response = await request(path, { redirect: 'manual' });
			expect({ path, status: response.status }).toEqual({ path, status: 302 });
			expect(response.headers.get('location')).toBe(`/login?next=${encodeURIComponent(path)}`);
		}
	});

	test('anonymous API calls answer 401, signed-in ones 403', async () => {
		expect((await request('/api/admin/editor-invites')).status).toBe(401);
		expect(
			(await request('/api/admin/editor-invites', { headers: { cookie: cookie('pro', 711) } }))
				.status
		).toBe(403);
	});

	test('a free account is sent to the pricing page for the paid apps', async () => {
		const response = await request('/newsmix', {
			headers: { cookie: cookie('free', 712) },
			redirect: 'manual'
		});
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('/pricing?next=%2Fnewsmix');
	});

	test('pro opens the paid apps but not the admin area', async () => {
		expect(
			(
				await request('/newsmix', {
					headers: { cookie: cookie('pro', 713) },
					redirect: 'manual'
				})
			).status
		).toBe(200);
		expect(
			(
				await request('/admin', {
					headers: { cookie: cookie('pro', 713) },
					redirect: 'manual'
				})
			).status
		).toBe(403);
	});

	test('max adds the origin timeline that pro may not open', async () => {
		const pro = await request('/viz/api/history/1', {
			headers: { cookie: cookie('pro', 714) },
			redirect: 'manual'
		});
		expect(pro.status).toBe(403);
		const max = await request('/viz/api/history/1', {
			headers: { cookie: cookie('max', 714) },
			redirect: 'manual'
		});
		expect(max.status).not.toBe(403);
	});

	test('editor has the brand tools but never the admin area', async () => {
		const body = await (
			await request('/api/me', { headers: { cookie: cookie('editor', 715) } })
		).json();
		expect(body.rights).toContain('brand');
		expect(body.rights).not.toContain('admin');
		expect(
			(
				await request('/admin', {
					headers: { cookie: cookie('editor', 715) },
					redirect: 'manual'
				})
			).status
		).toBe(403);
	});

	test('admin opens the admin area', async () => {
		// Admin is role-backed: the pass is only trusted with a grant behind it.
		roles.set('tg:716', 'admin');
		const response = await request('/admin', {
			headers: { cookie: sessionCookie(716) },
			redirect: 'manual'
		});
		expect(response.status).toBe(200);
		roles.delete('tg:716');
	});
});

describe('AI provider keys and geolocation', () => {
	// A 1x1 JPEG is not needed: the server treats the frame as an opaque data URL.
	const frame = `data:image/jpeg;base64,${Buffer.from('frame-bytes').toString('base64')}`;
	const session = sessionCookie(777, 'analyst');

	test('the profile offers the AI providers', async () => {
		const response = await request('/profile', { headers: { cookie: session } });
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('AI providers');
	});

	test('a key is stored encrypted and only its hint comes back', async () => {
		const response = await json(
			'/api/ai/keys',
			'POST',
			{ provider: 'openrouter', key: 'good-provider-key', model: 'test/model' },
			{ cookie: session }
		);
		expect(response.status).toBe(200);
		const result = await response.json();
		expect(result).toMatchObject({ ok: true, verified: true });
		expect(JSON.stringify(result)).not.toContain('good-provider-key');
		expect(result.keys).toEqual([
			expect.objectContaining({ provider: 'openrouter', hint: 'good-p…-key', model: 'test/model' })
		]);
		const stored = aiKeys.get('777:openrouter')!;
		expect(stored.key.startsWith('v1.')).toBe(true);
		expect(stored.key).not.toContain('good-provider-key');

		// Another account sees nothing of it.
		const other = await (
			await request('/api/ai/keys', { headers: { cookie: sessionCookie(888) } })
		).json();
		expect(other.keys).toEqual([]);
	});

	test('an invalid key is refused before it is stored', async () => {
		const response = await json(
			'/api/ai/keys',
			'POST',
			{ provider: 'openrouter', key: 'short' },
			{ cookie: session }
		);
		expect(response.status).toBe(400);
		const anonymous = await request('/api/ai/keys');
		expect(anonymous.status).toBe(401);
	});

	test('a frame is geolocated through the stored key', async () => {
		const response = await json(
			'/api/ai/geolocate',
			'POST',
			{ image: frame, hint: 'Coastal town, 2025' },
			{ cookie: session }
		);
		expect(response.status).toBe(200);
		const result = await response.json();
		expect(result).toMatchObject({
			provider: 'openrouter',
			model: 'test/model',
			analysis: {
				candidates: [{ place: 'Exampleabad', lat: 50.1234, lng: 30.5678 }],
				textFound: ['ТЕСТ']
			}
		});
		const call = providerCalls.filter((row) => row.path === '/chat/completions').at(-1)!;
		expect(call.auth).toBe('Bearer good-provider-key');
		expect(JSON.stringify(call.body)).toContain('Coastal town, 2025');
		expect(JSON.stringify(call.body)).toContain('image_url');
		// The successful call is stamped on the stored key, shortly after the answer.
		const stamped = () => aiKeys.get('777:openrouter')?.lastUsedAt;
		for (let wait = 0; wait < 40 && !stamped(); wait++) await Bun.sleep(50);
		expect(stamped()).toBeTruthy();
	});

	test('without a key the tool says what to do', async () => {
		const response = await json(
			'/api/ai/geolocate',
			'POST',
			{ image: frame },
			{ cookie: sessionCookie(999) }
		);
		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ error: 'no-key' });
	});

	test('a frame that is not an image is refused', async () => {
		const response = await json(
			'/api/ai/geolocate',
			'POST',
			{ image: 'not-an-image' },
			{ cookie: session }
		);
		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ error: 'invalid-image' });
	});

	test('removing the key unlinks the provider', async () => {
		const response = await request('/api/ai/keys?provider=openrouter', {
			method: 'DELETE',
			headers: { cookie: session }
		});
		expect(response.status).toBe(200);
		expect((await response.json()).keys).toEqual([]);
		expect(aiKeys.has('777:openrouter')).toBe(false);
	});
});
