import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHash, createHmac } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NEWSMIX_SOURCES, startFakeDataApi, type FakeGift } from '../support/fakeDataApi.js';

const BOT_TOKEN = 'test-bot-token';
const tmp = mkdtempSync(join(tmpdir(), 'mn-e2e-'));

const port = 5200 + Math.floor(Math.random() * 600);
const origin = `http://127.0.0.1:${port}`;
let server: ReturnType<typeof Bun.spawn> | undefined;
/** Node refuses to call some ports, 6665 to 6669 among them. From 7200 on none is on that list. */
const dataPort = port + 2000;
let dataApi: ReturnType<typeof startFakeDataApi> | undefined;

const request = (path: string, init?: RequestInit) =>
	fetch(`${origin}${path}`, { ...init, signal: AbortSignal.timeout(30_000) });

const sign = (payload: string) =>
	createHmac('sha256', BOT_TOKEN).update(payload).digest('base64url');

/** One site session plus the derived pass: every app reads the same identity. */
const accessCookie = (plan: string, uid: number) => {
	const payload = Buffer.from(JSON.stringify({ uid, plan, exp: Date.now() + 3_600_000 })).toString(
		'base64url'
	);
	const session = Buffer.from(
		JSON.stringify({
			sub: String(uid),
			name: `User ${uid}`,
			provider: 'telegram',
			exp: Date.now() + 3_600_000
		})
	).toString('base64url');
	return `mn-session=${session}.${sign(session)}; mn-access=${payload}.${sign(payload)}`;
};

/** Legacy Google session: no email claim, exactly like the stored admin grant. */
const sessionCookie = (sub: string) => {
	const payload = Buffer.from(
		JSON.stringify({
			sub,
			name: 'Admin',
			provider: 'google',
			exp: Date.now() + 3_600_000
		})
	).toString('base64url');
	return `mn-session=${payload}.${sign(payload)}`;
};

beforeAll(async () => {
	dataApi = startFakeDataApi(dataPort);
	server = Bun.spawn(['bun', 'run', 'dev', '--', '--port', String(port), '--host', '127.0.0.1'], {
		cwd: process.cwd(),
		env: {
			...process.env,
			TELEGRAM_BOT_TOKEN: BOT_TOKEN,
			BACKEND_API_KEY: 'test-backend-key',
			// A local stub, never the hosted backend: the site only reaches data over HTTP.
			API_BASE_URL: `http://127.0.0.1:${dataPort}`,
			MN_USAGE_FILE: join(tmp, 'usage.json'),
			GOOGLE_CLIENT_ID: 'test-client',
			GOOGLE_CLIENT_SECRET: 'test-secret',
			GOOGLE_REDIRECT_URI: `${origin}/auth/callback/google`,
			// Public key only: the profile offers push, nothing can actually be sent.
			VAPID_PUBLIC_KEY: 'test-vapid-public-key',
			// A fallback admin, so role checks work without the data API knowing the account.
			FALLBACK_ROLE_GRANTS: ['email:admin@example.com', 'google:200000000000000000002']
				.map((subject) => `${createHash('sha256').update(subject).digest('hex')}:admin`)
				.join(',')
		},
		stdout: 'ignore',
		stderr: process.env.E2E_VERBOSE ? 'inherit' : 'ignore'
	});
	// Vite can take minutes to boot on a loaded machine, so wait generously.
	for (let attempt = 0; attempt < 480; attempt++) {
		// A server that ended will not answer any more.
		if (server.exitCode !== null || server.signalCode !== null) {
			throw new Error(`Dev server ended early: ${server.signalCode ?? server.exitCode}`);
		}
		try {
			const response = await fetch(origin, { signal: AbortSignal.timeout(1000) });
			if (response.ok) return;
		} catch {
			// Server not listening yet.
		}
		await Bun.sleep(250);
	}
	throw new Error('Dev server did not become ready');
}, 300_000);

afterAll(() => {
	server?.kill();
	dataApi?.stop(true);
}, 10_000);

describe('site routes', () => {
	test('home page renders the brand and hero', async () => {
		const response = await request('/');
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('MilitärNews');
		expect(html).toContain('href="/viz"');
		expect(html).toContain('href="/newsmix"');
		expect(html).not.toContain('href="https://viz-sv.vercel.app"');
	});

	test('app subpages require login', async () => {
		for (const route of ['/viz', '/geo', '/chart', '/newsmix', '/socmed']) {
			const response = await fetch(`${origin}${route}`, { redirect: 'manual' });
			expect(response.status).toBe(302);
			expect(response.headers.get('location')).toContain('/login?next=');
		}
	});

	test('percent-encoded app paths still require login', async () => {
		// The router decodes `%67` to `g`, so `/%67eo` is the geo page and must be gated too.
		for (const route of ['/%67eo', '/%76iz', '/%63hart', '/%6eewsmix', '/%73ocmed', '/%61dmin']) {
			const response = await fetch(`${origin}${route}`, { redirect: 'manual' });
			expect(response.status).toBe(302);
			expect(response.headers.get('location')).toContain('/login?next=');
		}
		const data = await fetch(`${origin}/%6eewsmix/__data.json`, { redirect: 'manual' });
		expect(await data.json()).toMatchObject({ type: 'redirect' });
	});

	test('intel keeps rendering when the stories endpoint fails', async () => {
		dataApi!.fail('/newsmix/stories', 500);
		const response = await request('/intel');
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).not.toContain('Latest stories');
		expect(html).toContain('What Newsmix collects');
	});

	test('a country page shows its neighbours and compares published figures', async () => {
		const html = await (await request('/intel/ua?with=ru')).text();
		expect(html).toContain('href="/intel/PL"');
		expect(html).toContain('Compared with other countries');
		// The country and the one it is compared with.
		expect(html).toContain('href="/intel/RU"');
		expect(html).toContain('Remove from the comparison: Russia');
		// Most countries have no published figures, but every one has a page.
		const small = await request('/intel/TV');
		expect(small.status).toBe(200);
		expect(await small.text()).not.toContain('Compared with other countries');
		expect((await request('/intel/XX')).status).toBe(404);
	});

	test('intel lists cross-channel stories and links each report to its source', async () => {
		const html = await (await request('/intel')).text();
		expect(html).toContain('Latest stories');
		expect(html).toContain('Air defence engaged over the capital overnight.');
		expect(html).toContain('Channels: 2');
		// A public channel opens its original post on Telegram.
		expect(html).toContain('href="https://t.me/frontreport/777"');
		// A channel without a handle falls back to its Newsmix page.
		expect(html).toContain('href="/newsmix/channel/43"');
	});

	test('the profile sends signed-out visitors to the login', async () => {
		const response = await fetch(`${origin}/profile`, { redirect: 'manual' });
		expect(response.status).toBe(302);
		expect(response.headers.get('location')).toBe('/login?next=%2Fprofile');
	});

	test('the profile shows plan, usage, invites and push once each', async () => {
		const html = await (
			await request('/profile', { headers: { cookie: accessCookie('pro', 4242) } })
		).text();
		expect(html).toContain('User 4242');
		expect(html).toContain('Signed in with Telegram');
		expect(html).toContain('Your plan');
		expect(html).toContain('Uses today');
		expect(html).toContain('Extend or upgrade');
		expect(html).toContain('href="/pricing"');
		expect(html).toContain('/invite/4242');
		expect(html).toContain('Push notifications');
		expect(html).toContain('Language and appearance settings');
		// Plans, the handbook and the watermark live on their own pages now.
		expect(html).not.toContain('t.me/MilitaerBot?start=buy_');
		expect(html).not.toContain('/docs/ptb-mn');
		expect(html).not.toContain('Templates and your default watermark');
		expect(html.match(/Log out/g)?.length).toBe(1);
	});

	test('the profile offers role shortcuts only to those roles', async () => {
		const admin = await (
			await request('/profile', { headers: { cookie: accessCookie('admin', 4243) } })
		).text();
		expect(admin).toContain('href="/admin"');
		expect(admin).toContain('Templates and your default watermark');
		expect(admin).toContain('Users, invites and telemetry');
		expect(admin).not.toContain('Uses today');
		expect(admin).not.toContain('Extend or upgrade');
		const max = await (
			await request('/profile', { headers: { cookie: accessCookie('max', 4244) } })
		).text();
		expect(max).toContain('Templates and your default watermark');
		expect(max).not.toContain('Users, invites and telemetry');
	});

	test('a signed-in free user is forwarded to /pricing', async () => {
		// A Telegram session cookie signed with the e2e bot token.
		const body = Buffer.from(
			JSON.stringify({
				sub: '42',
				name: 'Free user',
				provider: 'telegram',
				exp: Date.now() + 3_600_000
			})
		).toString('base64url');
		const signature = createHmac('sha256', BOT_TOKEN).update(body).digest('base64url');
		const cookie = `mn-session=${body}.${signature}`;
		for (const route of ['/viz', '/geo', '/chart', '/newsmix', '/socmed']) {
			const response = await fetch(`${origin}${route}`, {
				redirect: 'manual',
				headers: { cookie }
			});
			expect(response.status).toBe(302);
			expect(response.headers.get('location')).toContain('/pricing?next=');
		}
		const pricing = await request('/pricing?next=%2Fviz', { headers: { cookie } });
		expect(pricing.status).toBe(200);
		const pricingHtml = await pricing.text();
		expect(pricingHtml).toContain('Viz');
		expect(pricingHtml).toContain('is part of Pro and Max');
		// Opened directly (e.g. from the profile), it is a plain plan overview.
		const overview = await (await request('/pricing', { headers: { cookie } })).text();
		expect(overview).not.toContain('is part of Pro and Max');
		expect(overview).toContain('Subscriptions with Telegram Stars');
	});

	test('a signed Pro pass unlocks the apps', async () => {
		const cookie = accessCookie('pro', 42);
		for (const route of ['/viz', '/geo', '/chart', '/newsmix', '/socmed']) {
			const response = await fetch(`${origin}${route}`, {
				redirect: 'manual',
				headers: { cookie }
			});
			expect(response.status).toBe(200);
		}
	}, 30_000);

	test('socmed renders the ported toolkit natively', async () => {
		const cookie = accessCookie('pro', 42);
		const html = await (
			await request('/socmed/twitter', {
				headers: { cookie }
			})
		).text();
		expect(html).toContain('Posts based on keywords');
		expect(html).not.toContain('<iframe');
	});

	test('socmed index offers quick search, the tool finder and all pages', async () => {
		const cookie = accessCookie('pro', 42);
		const html = await (await request('/socmed', { headers: { cookie } })).text();
		expect(html).toContain('Quick search');
		expect(html).toContain('Find a tool');
		expect(html).toContain('href="/socmed/Twitter"');
		expect(html).toContain('href="/socmed/G%2BLink"');
		expect(html).not.toMatch(/arrow-left|>Back</);
	});

	test('socmed finder results render from the ?q= parameter', async () => {
		const cookie = accessCookie('pro', 42);
		const html = await (await request('/socmed?q=location', { headers: { cookie } })).text();
		expect(html).toContain('Matching tools:');
		expect(html).toContain('Posts based on location');
	});

	test('socmed pages resolve encoded ids, link to other pages and 404 otherwise', async () => {
		const cookie = accessCookie('pro', 42);
		const page = await request('/socmed/G%2BLink', { headers: { cookie } });
		expect(page.status).toBe(200);
		const html = await page.text();
		expect(html).toContain('LinkedIn');
		expect(html).toContain('Other tool pages');
		expect(html).toContain('id="tool-0-0"');
		const missing = await request('/socmed/nope', { headers: { cookie } });
		expect(missing.status).toBe(404);
	});

	test('viz offers the memes collection', async () => {
		const cookie = accessCookie('pro', 42);
		const html = await (await request('/viz', { headers: { cookie } })).text();
		expect(html).toContain('memes');
	});

	test('docs, brand and changelog render', async () => {
		for (const route of ['/docs', '/brand', '/changelog', '/settings']) {
			const response = await request(route);
			expect(response.status).toBe(200);
		}
		const docs = await (await request('/docs')).text();
		expect(docs).toContain('Getting started');
		expect(docs).toContain('Plans and limits');
		expect(docs).toContain('href="/docs/mcp"');
		expect((await request('/api/push')).status).toBe(401);
		const changelog = await (await request('/changelog')).text();
		expect(changelog).toContain('DEC 2026');
		expect(changelog).toContain('newsmix');
		expect(changelog).not.toContain('github.com');
	});

	test('about page tells the mission and shows channel figures', async () => {
		const response = await request('/about');
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('Daily greetings from the propaganda machine');
		expect(html).toContain('#1 German geopolitics channel');
		expect(html).toContain('ERR24');
		expect(html).toContain('about-flow');
		expect(html).toContain('@MilitaerNews');
		expect(html).toContain('2.09%');
		expect(html).toContain('/newsmix/channel/@militaernews');
		// Live from Telegram when a bot token is set, else the dated snapshot.
		expect(html).toMatch(/\b\d{2,3}[.,]\d{3}\b/);
		expect(html).toContain('x.com/MilitaernewsDE');
		expect(html).not.toContain('/newsmix/stats');
		expect(html).not.toContain('sponsored');
	});

	test('Newsmix stats are public and come from the data API', async () => {
		const response = await request('/newsmix/stats');
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('Newsmix in numbers');
		expect(html).toContain('What the sources posted');
		expect(html).toContain('Outside Channel');
		expect(html).toContain('Newsmix Ukraine');
		expect(html).toContain('/newsmix/channel/@alpha');
		expect(html).toContain('@newsmix_ukraine');
		expect(html).not.toContain('Requires a Pro pass');
	});

	test('the channel compare page puts two picked channels side by side', async () => {
		const first = await request('/newsmix/compare');
		expect(first.status).toBe(200);
		const html = await first.text();
		expect(html).toContain('Compare channels');
		expect(html).toContain('Pick two channels');

		// The picker is a combobox rendered client-side, so the ids come from the mock's sources.
		const ids = NEWSMIX_SOURCES.map((source) => String(source.channelid));
		expect(ids).toHaveLength(2);
		const paired = await request(`/newsmix/compare?a=${ids[0]}&b=${ids[1]}`);
		expect(paired.status).toBe(200);
		const pairedHtml = await paired.text();
		expect(pairedHtml).toContain('Times cited');
		expect(pairedHtml).not.toContain('Pick two channels');
		// Open to all, but the rest of the figures comes with the pass of the channel pages.
		expect(pairedHtml).toContain('With a pass you also see');
		expect(pairedHtml).not.toContain('Who cites whom');
		expect(pairedHtml).not.toContain('Own posts');

		const headers = { cookie: accessCookie('pro', 9) };
		const inside = await request(`/newsmix/compare?a=${ids[0]}&b=${ids[1]}`, { headers });
		const insideHtml = await inside.text();
		expect(insideHtml).toContain('Who cites whom');
		expect(insideHtml).toContain('Own posts');
		expect(insideHtml).not.toContain('With a pass you also see');

		// Handles work too, and a channel is never compared with itself.
		const same = await request('/newsmix/compare?a=@frontreport&b=@frontreport');
		expect(await same.text()).toContain('Pick a second channel');
	});

	test('a language list shows the figure it is sorted by', async () => {
		// Language lists are members-only.
		const headers = { cookie: accessCookie('pro', 9) };
		const byCited = await request('/newsmix/language/German?sort=cited', { headers });
		expect(byCited.status).toBe(200);
		// The unit beside the figure of each row, not the sort button ("Most cited").
		expect(await byCited.text()).toContain('>citations</span>');
		const byName = await request('/newsmix/language/German?sort=name', { headers });
		expect(await byName.text()).not.toContain('>citations</span>');
	});

	test('licences page lists real dependencies without the old MiniMap footer', async () => {
		const response = await request('/about/licenses');
		expect(response.status).toBe(200);
		const html = await response.text();
		expect(html).toContain('SvelteKit');
		expect(html).toContain('python-telegram-bot');
		expect(html).not.toContain('MiniMap attributions');
		expect(html).not.toContain('Last updated');
	});

	test('chart suite offers the extra chart types and geo its place search and panels', async () => {
		const cookie = accessCookie('pro', 42);
		const chart = await (await request('/chart', { headers: { cookie } })).text();
		expect(chart).toContain('Area');
		expect(chart).toContain('Scatter');
		const geo = await (await request('/geo', { headers: { cookie } })).text();
		expect(geo).toContain('Place or coordinates');
		for (const tab of ['points', 'find', 'layers', 'picture'])
			expect(geo).toContain(`id="geo-tab-${tab}"`);
	});

	test('admin stats reject unauthenticated requests', async () => {
		const response = await request('/api/admin/stats');
		expect(response.status).toBe(403);
	});

	test('admin stats read recorded payments from the data API', async () => {
		dataApi!.state.payments = [{ payload: 'mn:pro:5', date: Date.now() }];
		try {
			const response = await request('/api/admin/stats', {
				headers: { cookie: accessCookie('admin', 1) }
			});
			expect(response.status).toBe(200);
			const body = await response.json();
			expect(body.subscriptions.payments).toBe(1);
			expect(body.subscriptions.active).toBe(1);
			expect(dataApi!.requests.some((row) => row.path === '/payments')).toBe(true);
		} finally {
			dataApi!.state.payments = [];
		}
	});

	test('Telegram WebApp login page and endpoint exist', async () => {
		const page = await request('/auth/webapp');
		expect(page.status).toBe(200);
		expect(await page.text()).toContain('Telegram WebApp');
		const rejected = await request('/api/telegram/webapp', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ initData: 'hash=deadbeef' })
		});
		expect(rejected.status).toBe(401);
	});

	test('brand render returns editable SVG and a real PNG', async () => {
		const response = await request('/api/brand/render', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				line1: 'MILITÄR',
				line2: 'NEWS',
				subline: 'Ä–g',
				accent: '#2ec5ff',
				font: 'blackout'
			})
		});
		expect(response.status).toBe(200);
		const data = await response.json();
		expect(data.svg).toContain('<text');
		expect(data.svgUrl.startsWith('data:image/svg+xml;base64,')).toBe(true);
		const png = Buffer.from(data.pngUrl.split(',')[1] ?? '', 'base64');
		expect(png.subarray(1, 4).toString()).toBe('PNG');
		expect(png.length).toBeGreaterThan(1000);
	});
	test('history API is limited to Max and admins', async () => {
		const cookie = accessCookie('max', 42);
		const anonymous = await fetch(`${origin}/viz/api/history/1`, { redirect: 'manual' });
		expect(anonymous.status).toBe(401);
		const pro = await request('/viz/api/history/1', {
			headers: { cookie: accessCookie('pro', 42) }
		});
		expect(pro.status).toBe(403);
		const allowed = await fetch(`${origin}/viz/api/history/1`, {
			redirect: 'manual',
			headers: { cookie }
		});
		// The backend may be unreachable in tests, but authorization must pass first.
		expect(allowed.status).not.toBe(403);
	});
	test('viz search needs a paid pass', async () => {
		const search = (cookie?: string) =>
			fetch(`${origin}/viz/api/search/text`, {
				method: 'POST',
				redirect: 'manual',
				headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
				body: JSON.stringify({ q: 'tank' })
			});
		expect((await search()).status).toBe(401);
		expect((await search(sessionCookie('100000000000000000009'))).status).toBe(403);
		// The backend may be unreachable in tests, but authorization must pass first.
		const pro = await search(accessCookie('pro', 42));
		expect([401, 403]).not.toContain(pro.status);
	});
	test('protected routes send a safe next URL to login', async () => {
		for (const route of ['/viz', '/chart', '/newsmix']) {
			const response = await fetch(`${origin}${route}`, { redirect: 'manual' });
			expect(response.status).toBe(302);
			expect(decodeURIComponent(response.headers.get('location') || '')).toContain(`next=${route}`);
		}
	});

	test('the interface offers Ukrainian and the login page has its radar emblem', async () => {
		const settings = await (await request('/settings')).text();
		expect(settings).toContain('Українська');
		const login = await (await request('/login')).text();
		expect(login).toContain('login-emblem');
		const about = await (await request('/about')).text();
		expect(about).toContain('id="about-reach"');
	});

	test('docs pages render with navigation and old slugs redirect', async () => {
		const plans = await (await request('/docs/plans')).text();
		expect(plans).toContain('60 calls');
		expect(plans).toContain('On this page');
		expect(plans).toContain('rel="next"');
		expect(plans).toContain('class="heading-anchor"');
		for (const [old, target] of [
			['ptb-mn', '/docs/posting-bot'],
			['ptb-mnchat', '/docs/community-bot'],
			['ptb-suggest', '/docs/suggest-bot'],
			['index', '/docs']
		]) {
			const response = await fetch(`${origin}/docs/${old}`, { redirect: 'manual' });
			expect(response.status).toBe(308);
			expect(response.headers.get('location')).toBe(target);
		}
		expect((await request('/docs/not-a-page')).status).toBe(404);
	});

	test('every response carries a short request id', async () => {
		for (const route of ['/', '/docs', '/viz', '/api/admin/stats']) {
			const response = await request(route);
			expect(response.headers.get('x-request-id')).toMatch(/^[a-z0-9-]{1,16}$/i);
		}
	});

	test('API errors expose the request id and session context', async () => {
		const response = await request('/api/admin/stats');
		expect(response.status).toBe(403);
		const body = await response.json();
		expect(body.requestId).toBe(response.headers.get('x-request-id'));
		expect(body.plan).toBe('free');
		expect(body.isAdmin).toBe(false);
	});

	test('error page offers a Telegram report deep link', async () => {
		const response = await request('/this-page-does-not-exist');
		expect(response.status).toBe(404);
		const html = await response.text();
		expect(html).toContain('Report error');
		expect(html).toContain('https://t.me/MilitaerBot?start=report_');
	});

	describe('native Newsmix routes', () => {
		const pass = accessCookie('pro', 9);

		test('content requires a paid pass', async () => {
			for (const route of ['/newsmix', '/newsmix/network']) {
				const response = await fetch(`${origin}${route}`, { redirect: 'manual' });
				expect(response.status).toBe(302);
				expect(response.headers.get('location')).toContain('/login?next=');
			}
		});

		test('old Newsmix pages point to the shared site', async () => {
			for (const [from, to] of [
				['/newsmix/about', '/about'],
				['/newsmix/privacy-policy', '/legal/privacy'],
				['/newsmix/terms-of-service', '/legal/terms']
			]) {
				const response = await fetch(`${origin}${from}`, { redirect: 'manual' });
				expect(response.status).toBe(308);
				expect(response.headers.get('location')).toBe(to);
			}
		});

		test('public pages render without a pass', async () => {
			for (const route of ['/legal/privacy', '/newsmix/stats']) {
				const response = await request(route);
				expect(response.status).toBe(200);
			}
		});

		test('a Pro pass unlocks the content', async () => {
			for (const route of ['/newsmix', '/newsmix/network']) {
				const response = await request(route, { headers: { cookie: pass } });
				expect(response.status).toBe(200);
			}
		});

		test('the channel index renders its content for a paid user', async () => {
			const html = await (await request('/newsmix', { headers: { cookie: pass } })).text();
			expect(html).toContain('Search channels');
		});

		test('an email session can search without a separate pass', async () => {
			const body = Buffer.from(
				JSON.stringify({
					sub: '200000000000000000001',
					name: 'Test Admin',
					provider: 'google',
					email: 'admin@example.com',
					exp: Date.now() + 3_600_000
				})
			).toString('base64url');
			const cookie = `mn-session=${body}.${sign(body)}`;
			const response = await fetch(`${origin}/newsmix?/search`, {
				method: 'POST',
				redirect: 'manual',
				headers: { cookie, origin, 'content-type': 'application/x-www-form-urlencoded' },
				body: 'name=test&bias='
			});
			expect(response.status).toBe(200);
			expect(response.headers.get('location')).toBeNull();
		});

		test('signed-in users can load the push endpoint', async () => {
			const response = await request('/api/push', { headers: { cookie: accessCookie('pro', 42) } });
			expect(response.status).toBe(200);
			expect(dataApi!.state.pushPlans.get('telegram:42')).toBe('pro');
		});

		test('one site session unlocks every app without a separate login', async () => {
			// Legacy admin Google session, no email claim and no access pass.
			const cookie = sessionCookie('200000000000000000002');
			for (const route of ['/viz', '/geo', '/chart', '/newsmix', '/socmed']) {
				const response = await fetch(`${origin}${route}`, {
					redirect: 'manual',
					headers: { cookie }
				});
				expect(response.status).toBe(200);
				expect(response.headers.get('location')).toBeNull();
			}
			const html = await (await request('/newsmix', { headers: { cookie } })).text();
			expect(html).toContain('Pending');
			expect(html).not.toContain('href="/auth/login"');
		});

		test('internal channel data is only sent to admins', async () => {
			const secrets = ['Collector Account Nine', 'Secret Destination', 'Admin Info'];
			for (const route of ['/newsmix/channel/42', '/newsmix/network']) {
				const html = await (await request(route, { headers: { cookie: pass } })).text();
				expect(html).toContain('Front Report');
				for (const secret of secrets) expect(html).not.toContain(secret);
				expect(html).not.toMatch(/"?rating"?:\s*7/);
			}
			const admin = accessCookie('admin', 1);
			const html = await (
				await request('/newsmix/channel/42', { headers: { cookie: admin } })
			).text();
			expect(html).toContain('Collector Account Nine');
			expect(html).toContain('Admin Info');
		});

		test('the language badge opens the list of a language’s channels', async () => {
			const channel = await (
				await request('/newsmix/channel/42', { headers: { cookie: pass } })
			).text();
			expect(channel).toContain('/newsmix/language/English');
			for (const query of ['', '?sort=cited', '?sort=name']) {
				const response = await request(`/newsmix/language/English${query}`, {
					headers: { cookie: pass }
				});
				expect(response.status).toBe(200);
				const html = await response.text();
				expect(html).toContain('Channels in English');
				expect(html).toContain('Front Report');
			}
			// Every language of the index is offered as a switch.
			const html = await (
				await request('/newsmix/language/English', { headers: { cookie: pass } })
			).text();
			expect(html).toContain('/newsmix/language/German');
			expect(
				(await request('/newsmix/language/Klingon', { headers: { cookie: pass } })).status
			).toBe(404);
		});

		test('channel pages chart the collected history', async () => {
			const html = await (
				await request('/newsmix/channel/42', { headers: { cookie: pass } })
			).text();
			expect(html).toContain('Collected history');
			expect(html).toContain('posts between');
		});

		test('channel pages show the reliability signals; only moderators can rate', async () => {
			const html = await (
				await request('/newsmix/channel/42', { headers: { cookie: pass } })
			).text();
			expect(html).toContain('Measured signals');
			expect(html).toContain('55%');
			expect(html).toContain('Own posts');
			expect(html).toContain('80%');
			expect(html).toContain('have not rated this channel');
			expect(html).not.toContain('Set the score');
			const body = new URLSearchParams({ channelId: '42', score: '5', note: 'x' });
			const denied = await request('/newsmix/channel/42?/reliability', {
				method: 'POST',
				body,
				headers: {
					cookie: pass,
					origin,
					'content-type': 'application/x-www-form-urlencoded'
				}
			});
			expect(denied.status).toBeGreaterThanOrEqual(400);
			const admin = await (
				await request('/newsmix/channel/42', { headers: { cookie: accessCookie('admin', 1) } })
			).text();
			expect(admin).toContain('Set the score');
		});

		test('network view lists tracked channels', async () => {
			const html = await (await request('/newsmix/network', { headers: { cookie: pass } })).text();
			expect(html).toContain('Front Report');
			expect(html).toContain('Find a channel');
			// The filter bar starts collapsed, with the facet counts in the panel.
			expect(html).toContain('aria-controls="nm-network-filters"');
			expect(html).toContain('2 of 2 channels');
		});

		describe('channel index at scale', () => {
			const channels = (query: string) =>
				request(`/newsmix/api/channels?${query}`, { headers: { cookie: pass } });
			// 2 hand-written channels plus 240 generated ones.
			const TOTAL = 242;

			test('the first page is server-rendered and only one page long', async () => {
				const html = await (await request('/newsmix', { headers: { cookie: pass } })).text();
				expect(html).toContain('Front Report');
				expect(html).toContain('Bulk Channel 039');
				expect(html).not.toContain('Bulk Channel 040');
				expect(html).not.toContain('Bulk Channel 240');
			});

			test('further pages load from the API until the end', async () => {
				const first = await channels('offset=40');
				expect(first.status).toBe(200);
				expect(first.headers.get('cache-control')).toContain('private');
				const page = await first.json();
				expect(page).toMatchObject({ total: TOTAL, offset: 40, next: 80 });
				expect(page.items).toHaveLength(40);
				expect(page.items[0].name).toBe('Bulk Channel 040');

				const last = await (await channels('offset=240')).json();
				expect(last.items.map((item: { name: string }) => item.name)).toEqual([
					'Bulk Channel 240',
					'Map Watch'
				]);
				expect(last.next).toBeNull();
			});

			test('filters, search and sort apply on the server', async () => {
				// Bulk channel i is Russian when i % 3 == 1 (region) and when i is odd (language).
				const both = await (await channels('region=RU&lang=Russian')).json();
				expect(both.total).toBe(40);
				expect(both.next).toBeNull();

				const search = await (await channels('q=ARTILLERY')).json();
				expect(search.total).toBe(24);

				const posts = await (await channels('sort=posts')).json();
				expect(posts.items[0].name).toBe('Bulk Channel 240');

				const named = await (await channels('q=front')).json();
				expect(named.items[0].name).toBe('Front Report');

				const legacy = await (
					await request('/newsmix?name=map', { headers: { cookie: pass } })
				).text();
				expect(legacy).toContain('Map Watch');
				expect(legacy).not.toContain('Bulk Channel 001');
			});

			test('pages carry no internal fields and need a paid pass', async () => {
				const body = await (await channels('offset=0')).text();
				for (const secret of ['rating', 'accountName', 'destination', 'Secret Destination']) {
					expect(body).not.toContain(secret);
				}
				const anonymous = await fetch(`${origin}/newsmix/api/channels`, { redirect: 'manual' });
				expect(anonymous.status).not.toBe(200);
				const free = await request('/newsmix/api/channels', {
					redirect: 'manual',
					headers: { cookie: sessionCookie('free-user') }
				});
				expect(free.status).not.toBe(200);
			});
		});

		test('a signed-in admin can search without a separate pass', async () => {
			const cookie = sessionCookie('200000000000000000002');
			const response = await fetch(`${origin}/newsmix?/search`, {
				method: 'POST',
				redirect: 'manual',
				headers: {
					cookie,
					origin,
					'content-type': 'application/x-www-form-urlencoded'
				},
				body: 'name=test&bias='
			});
			expect(response.status).toBe(200);
			expect(response.headers.get('location')).toBeNull();
		});
	});

	describe('viewer and rights', () => {
		test('/api/me returns the user, role and named rights', async () => {
			const anonymous = await (await request('/api/me')).json();
			expect(anonymous).toMatchObject({ user: null, role: 'free', rights: [] });
			const pro = await (
				await request('/api/me', { headers: { cookie: accessCookie('pro', 42) } })
			).json();
			expect(pro).toMatchObject({ user: { sub: '42' }, role: 'pro', rights: ['apps'] });
			const admin = await (
				await request('/api/me', { headers: { cookie: accessCookie('admin', 42) } })
			).json();
			expect(admin.rights).toEqual(expect.arrayContaining(['apps', 'brand', 'moderate', 'admin']));
		});

		test('Newsmix APIs answer 401 anonymously and 403 without a plan', async () => {
			expect((await request('/newsmix/api/favorites')).status).toBe(401);
			const free = sessionCookie('free-user');
			expect((await request('/newsmix/api/favorites', { headers: { cookie: free } })).status).toBe(
				403
			);
			const paid = await request('/newsmix/api/favorites', {
				headers: { cookie: accessCookie('pro', 42) }
			});
			expect(paid.status).toBe(200);
		});

		test('tampered cookies are cleared and treated as anonymous', async () => {
			const response = await fetch(`${origin}/viz`, {
				redirect: 'manual',
				headers: { cookie: 'mn-session=forged.signature; mn-access=forged.signature' }
			});
			expect(response.status).toBe(302);
			expect(response.headers.get('location')).toContain('/login?next=');
			const cleared = response.headers.getSetCookie().join('\n');
			expect(cleared).toContain('mn-session=;');
			expect(cleared).toContain('mn-access=;');
		});

		test('a pass without a session never authenticates on its own', async () => {
			const pass = accessCookie('admin', 42).split('; ')[1];
			const response = await fetch(`${origin}/admin`, {
				redirect: 'manual',
				headers: { cookie: pass }
			});
			expect(response.status).toBe(302);
			expect(response.headers.get('location')).toContain('/login?next=');
		});
	});

	describe('access levels', () => {
		test('admin area and telemetry are admin-only', async () => {
			// Anonymous visitors are sent to log in; APIs answer 401.
			for (const route of [
				'/admin',
				'/admin/health',
				'/admin/gifts',
				'/admin/usage',
				'/admin/access',
				'/admin/collectors'
			]) {
				const denied = await fetch(`${origin}${route}`, { redirect: 'manual' });
				expect(denied.status).toBe(302);
				expect(denied.headers.get('location')).toBe(`/login?next=${encodeURIComponent(route)}`);
			}
			expect((await request('/api/admin/telemetry')).status).toBe(401);
			// Signed in without the admin right: 403, never a redirect loop.
			const pro = accessCookie('pro', 43);
			const forbidden = await fetch(`${origin}/admin`, {
				redirect: 'manual',
				headers: { cookie: pro }
			});
			expect(forbidden.status).toBe(403);
			expect((await request('/api/admin/telemetry', { headers: { cookie: pro } })).status).toBe(
				403
			);
			const adminCookie = accessCookie('admin', 42);
			for (const path of ['/admin', '/admin/health', '/admin/usage', '/admin/access']) {
				const response = await request(path, { headers: { cookie: adminCookie } });
				expect(response.status).toBe(200);
				expect(response.headers.get('cache-control')).toBe('private, no-store');
			}
			const gifts = await request('/admin/gifts', { headers: { cookie: adminCookie } });
			expect(gifts.status).toBe(200);
			const giftsHtml = await gifts.text();
			expect(giftsHtml).toContain('Create gift code');
			expect(giftsHtml).toContain('Custom code (optional)');
			// One console: every page carries the section navigation, none a back link.
			expect(giftsHtml).toContain('aria-label="Admin console"');
			expect(giftsHtml).toMatch(/href="\/admin\/gifts"[^>]*aria-current="page"/);
			expect(giftsHtml).toContain('noindex');
			const health = await (
				await request('/admin/health', { headers: { cookie: adminCookie } })
			).text();
			// The mock answers: the panels show the service, database and host figures.
			expect(health).toContain('Data API');
			expect(health).toContain('6402 MB');
			expect(health).toContain('Recent server errors');
			// And when the backend fails, each panel says so instead of failing the page.
			dataApi?.fail('/health', 500, 1);
			dataApi?.fail('/gateway/status', 500, 1);
			const down = await (
				await request('/admin/health', { headers: { cookie: adminCookie } })
			).text();
			expect(down).toContain('No status data');
			expect(down).toContain('Services, server and database could not be read');
			const response = await request('/api/admin/telemetry', {
				headers: { cookie: adminCookie }
			});
			expect(response.status).toBe(200);
			const body = await response.json();
			expect(body.total).toBeGreaterThan(0);
			expect(Array.isArray(body.series)).toBe(true);
		});

		test('editors get unlimited tools and brand access, but no telemetry', async () => {
			const cookie = accessCookie('editor', 7);
			expect((await request('/admin', { headers: { cookie } })).status).toBe(403);
			expect((await request('/api/admin/telemetry', { headers: { cookie } })).status).toBe(403);
			for (const route of ['/viz', '/geo', '/chart']) {
				const response = await request(route, { headers: { cookie } });
				expect(response.status).toBe(200);
			}
			const brand = await request('/api/brand/config', { headers: { cookie } });
			expect(await brand.json()).toMatchObject({ admin: false, custom: true });
			const history = await request('/viz/api/history/1', { headers: { cookie } });
			expect(history.status).not.toBe(403);
		});

		test('Max users get brand access but no telemetry', async () => {
			const cookie = accessCookie('max', 8);
			expect((await request('/admin', { headers: { cookie } })).status).toBe(403);
			const brand = await request('/api/brand/config', { headers: { cookie } });
			expect(await brand.json()).toMatchObject({ admin: false, custom: true });
		});

		test('the chart watermark is read by everyone and changed only with the brand right', async () => {
			const put = (cookie: string | null, watermark: unknown) =>
				request('/api/brand/config', {
					method: 'PUT',
					headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
					body: JSON.stringify({ watermark })
				});
			const logo = { asset: 'logo', positions: ['bottom-right', 'top-left'], opacity: 0.6 };

			const page = await (await request('/brand')).text();
			expect(page).toContain('brand-chart-watermark');
			const initial = await (await request('/api/brand/config')).json();
			expect(initial.watermark).toEqual({
				asset: 'wordmark',
				positions: ['bottom-left', 'top-right'],
				opacity: 1
			});

			expect((await put(null, logo)).status).toBe(403);
			expect((await put(accessCookie('pro', 9), logo)).status).toBe(403);
			const editor = accessCookie('editor', 7);
			expect(
				(await put(editor, { asset: 'huge', positions: ['top-left'], opacity: 1 })).status
			).toBe(400);

			const saved = await put(editor, logo);
			expect(saved.status).toBe(200);
			expect((await saved.json()).watermark).toEqual(logo);
			const pro = accessCookie('pro', 9);
			const read = await (await request('/api/brand/config', { headers: { cookie: pro } })).json();
			expect(read).toMatchObject({ custom: false, watermark: logo });
			const chart = await (await request('/chart', { headers: { cookie: pro } })).text();
			expect(chart).toContain('data-watermark="logo"');
			expect(chart).toContain('data-corner="bottom-right"');

			const reset = { asset: 'wordmark', positions: ['bottom-left', 'top-right'], opacity: 1 };
			expect((await put(editor, reset)).status).toBe(200);
			const after = await (await request('/chart', { headers: { cookie: pro } })).text();
			expect(after).toContain('data-watermark="wordmark"');
		});
	});

	describe('gift codes', () => {
		const redeem = (code: string, uid: number) =>
			request('/api/gift', {
				method: 'POST',
				headers: { 'content-type': 'application/json', cookie: accessCookie('pro', uid) },
				body: JSON.stringify({ code })
			});
		const seed = (code: string, fields: Partial<FakeGift> = {}) => {
			const gift: FakeGift = {
				code,
				kind: 'pro',
				days: 2,
				maxUses: 1,
				validFrom: null,
				validUntil: null,
				createdAt: Date.now(),
				claims: [],
				...fields
			};
			dataApi?.state.gifts.set(code, gift);
			return gift;
		};

		test('a multi-use code serves each account once until it is used up', async () => {
			seed('MULTI-TEST', { maxUses: 2, days: 3 });
			const first = await redeem('MULTI-TEST', 11);
			expect(first.status).toBe(200);
			expect(await first.json()).toMatchObject({ kind: 'pro', days: 3 });
			expect(first.headers.get('set-cookie')).toContain('mn-access=');
			expect((await redeem('MULTI-TEST', 12)).status).toBe(200);
			const third = await redeem('MULTI-TEST', 13);
			expect(third.status).toBe(409);
			expect(await third.json()).toMatchObject({ error: 'exhausted' });
			// The same account never claims twice.
			const again = await redeem('MULTI-TEST', 11);
			expect(again.status).toBe(409);
			expect(await again.json()).toMatchObject({ error: 'claimed' });
		});

		test('a code only works inside its validity window', async () => {
			seed('NOT-YET', { validFrom: Date.now() + 60_000 });
			const early = await redeem('NOT-YET', 14);
			expect(early.status).toBe(409);
			expect(await early.json()).toMatchObject({ error: 'not-started' });
			seed('TOO-LATE', { validUntil: Date.now() - 60_000 });
			const late = await redeem('TOO-LATE', 15);
			expect(late.status).toBe(409);
			expect(await late.json()).toMatchObject({ error: 'expired' });
		});

		test('the admin pages list a code, chart its claims and save edits', async () => {
			const adminCookie = accessCookie('admin', 42);
			seed('ADMIN-TEST', {
				kind: 'pro',
				days: 5,
				maxUses: 3,
				claims: [{ uid: '4242', at: Date.UTC(2026, 11, 19, 12) }]
			});
			const list = await (
				await request('/admin/gifts', { headers: { cookie: adminCookie } })
			).text();
			expect(list).toContain('ADMIN-TEST');
			const detail = await (
				await request('/admin/gifts/ADMIN-TEST', { headers: { cookie: adminCookie } })
			).text();
			expect(detail).toContain('Claims per day');
			expect(detail).toContain('4242');
			const saved = await request('/admin/gifts/ADMIN-TEST?/update', {
				method: 'POST',
				redirect: 'manual',
				headers: {
					'content-type': 'application/x-www-form-urlencoded',
					accept: 'application/json',
					origin,
					cookie: adminCookie
				},
				body: new URLSearchParams({
					code: 'ADMIN-TEST',
					kind: 'max',
					days: '9',
					maxUses: '2'
				}).toString()
			});
			expect(await saved.json()).toMatchObject({ type: 'success' });
			expect(dataApi?.state.gifts.get('ADMIN-TEST')).toMatchObject({
				kind: 'max',
				days: 9,
				maxUses: 2
			});
		});
	});
});
