import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { isPageData, keeping, keptPages, keyOf, pageOf } from '../../frontend/src/lib/offline.js';
import { m } from '../../frontend/src/lib/paraglide/messages.js';
import { PROJECTS } from '../../frontend/src/lib/projects.js';
import { SITE_PAGES } from '../../frontend/src/lib/sitePages.js';

const ROUTES = 'frontend/src/routes';
const LOCALES = ['en', 'de', 'uk'] as const;
const at = (path: string) => new URL(path, 'https://site.test');

/** True when the page or one of the layouts above it is rendered on demand. */
function onDemand(route: string): boolean {
	const parts = route.split('/').filter(Boolean);
	const folders = parts.map((_, i) => `${ROUTES}/${parts.slice(0, i + 1).join('/')}`);
	const files = [
		...folders.flatMap((folder) => [`${folder}/+layout.ts`, `${folder}/+layout.server.ts`]),
		`${ROUTES}/${parts.join('/')}/+page.ts`,
		`${ROUTES}/${parts.join('/')}/+page.server.ts`
	];
	return files.some(
		(file) => existsSync(file) && readFileSync(file, 'utf8').includes('prerender = false')
	);
}

describe('what stays on the device', () => {
	test('built pages are really built, rendered ones are not', () => {
		const built = {
			'/': '/',
			'/about/licenses': '/about/licenses',
			'/brand': '/brand',
			'/changelog': '/changelog',
			'/docs': '/docs',
			'/docs/plans': '/docs/[slug]',
			'/legal': '/legal',
			'/legal/privacy': '/legal/[slug]',
			'/research': '/research',
			'/research/some-paper': '/research/[paper]',
			'/settings': '/settings',
			'/socmed/converters': '/socmed/converters',
			'/tools': '/tools'
		};
		for (const [path, route] of Object.entries(built)) {
			expect([path, keeping(path)]).toEqual([path, 'built']);
			expect(existsSync(`${ROUTES}${route}/+page.svelte`)).toBe(true);
			expect([route, onDemand(route)]).toEqual([route, false]);
		}
		const rendered = {
			'/about': '/about',
			'/intel': '/intel',
			'/intel/UA': '/intel/[region]',
			'/newsmix/stats': '/newsmix/stats',
			'/pricing': '/pricing'
		};
		for (const [path, route] of Object.entries(rendered)) {
			expect([path, keeping(path)]).toEqual([path, 'rendered']);
			expect([route, onDemand(route)]).toEqual([route, true]);
		}
	});

	test('nothing that belongs to an account or needs a pass is kept', () => {
		const paths = [
			'/profile',
			'/login',
			'/admin',
			'/admin/users',
			'/newsmix',
			'/newsmix/channel/42',
			'/newsmix/favorites',
			'/newsmix/compare',
			'/viz',
			'/geo',
			'/chart',
			'/litfass',
			'/socmed',
			'/socmed/twitter',
			'/gift/abc',
			'/invite/abc',
			'/api/me',
			'/docsearch',
			'/about/other'
		];
		for (const path of paths) {
			expect([path, keeping(path)]).toEqual([path, null]);
			expect(keyOf(at(path))).toBeNull();
			expect(keyOf(at(`${path}/__data.json`))).toBeNull();
		}
	});

	test('a request finds its page', () => {
		expect(pageOf('/docs/plans')).toBe('/docs/plans');
		expect(pageOf('/docs/plans/__data.json')).toBe('/docs/plans');
		expect(pageOf('/__data.json')).toBe('/');
		expect(isPageData('/__data.json')).toBe(true);
		expect(isPageData('/docs/data.json')).toBe(false);
	});

	test('the query only counts where the server reads it', () => {
		expect(keyOf(at('/changelog?q=map'))).toBe('/changelog');
		expect(keyOf(at('/docs/plans/__data.json?x-sveltekit-invalidated=01'))).toBe(
			'/docs/plans/__data.json'
		);
		expect(keyOf(at('/newsmix/stats?range=90d'))).toBe('/newsmix/stats?range=90d');
		expect(keyOf(at('/intel/UA/__data.json?x-sveltekit-invalidated=01'))).toBe(
			'/intel/UA/__data.json'
		);
		// Newsmix leaves its layout out of the answer when the app has it already.
		expect(keyOf(at('/newsmix/stats/__data.json?x-sveltekit-invalidated=001'))).toBeNull();
	});

	test('the list of saved pages names each page once', () => {
		expect(
			keptPages([
				'https://site.test/',
				'https://site.test/newsmix/stats',
				'https://site.test/newsmix/stats?range=7d',
				'https://site.test/docs/plans/__data.json',
				'https://site.test/login'
			])
		).toEqual(['/', '/newsmix/stats']);
	});
});

describe('the page without a connection', () => {
	const html = readFileSync('frontend/static/offline.html', 'utf8');
	const json = (id: string) =>
		JSON.parse(
			html.split(`<script type="application/json" id="${id}">`)[1].split('</script>')[0]
		) as Record<string, never>;

	test('says everything in all three languages', () => {
		const texts: Record<string, Record<string, string>> = json('texts');
		expect(Object.keys(texts)).toEqual([...LOCALES]);
		const slots = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
		for (const [key, text] of Object.entries(texts.en)) {
			for (const locale of LOCALES) {
				expect([locale, key, Boolean(texts[locale][key]?.trim())]).toEqual([locale, key, true]);
				expect(slots(texts[locale][key])).toEqual(slots(text));
			}
			expect(html).toContain(key);
		}
		expect(Object.keys(texts.de)).toEqual(Object.keys(texts.en));
		expect(Object.keys(texts.uk)).toEqual(Object.keys(texts.en));
	});

	/** The guides exist in German and English; everybody else reads the English ones. */
	const guide = (path: string, locale: string) =>
		readFileSync(`docs/site/${locale === 'de' ? 'de' : 'en'}/${path.slice(6)}.md`, 'utf8')
			.match(/^title:\s*(.+)$/m)?.[1]
			.replace(/^(["'])(.*)\1$/, '$2');

	test('calls the pages what the site calls them', () => {
		const names: Record<string, string[]> = json('names');
		for (const [path, own] of Object.entries(names)) {
			if (path.startsWith('/docs/')) {
				expect([path, ...own]).toEqual([path, ...LOCALES.map((locale) => guide(path, locale))]);
				continue;
			}
			const page = SITE_PAGES.find(({ href }) => href === path);
			const tool = PROJECTS.find(({ href }) => href === path);
			const label = path === '/legal' ? m.aboutLegal : (page?.menuLabel ?? page?.label);
			const expected = LOCALES.map((locale) =>
				label
					? (label as (inputs: object, options: object) => string)({}, { locale })
					: tool?.text[locale === 'de' ? 'de' : 'en'].name
			);
			expect([path, ...own]).toEqual([path, ...(expected as string[])]);
		}
		// Whatever can be saved or asked for has a name.
		for (const file of readdirSync('docs/site/en')) {
			expect(names).toHaveProperty([`/docs/${file.replace(/\.md$/, '')}`]);
		}
		for (const { href, need } of SITE_PAGES) if (!need) expect(names).toHaveProperty([href]);
		for (const { href, kind } of PROJECTS) {
			if (kind === 'tool' && href.startsWith('/')) expect(names).toHaveProperty([href]);
		}
	});

	test('asks nobody else for anything', () => {
		const sources = [...html.matchAll(/(?:src|href)="([^"]+)"|url\('([^']+)'\)/g)].map(
			([, attribute, style]) => attribute ?? style
		);
		expect(sources.length).toBeGreaterThan(0);
		for (const source of sources) expect(source).toMatch(/^[/#]/);
	});
});

describe('the service worker', () => {
	type Handler = (event: unknown) => void;
	const handlers: Record<string, Handler> = {};
	const saved: Record<string, unknown> = {};
	const stores = new Map<string, Map<string, Response>>();
	const PAGES = 'mn-sv-v5-pages';
	/** What the network answers; `null` means there is no connection. */
	let network: ((path: string) => Response) | null = null;
	let asked: string[] = [];

	const url = (request: string | { url: string }) =>
		new URL(typeof request === 'string' ? request : request.url, 'https://site.test').href;
	const bare = (address: string) => address.split('?')[0];
	const open = (name: string) => {
		const store = stores.get(name) ?? new Map<string, Response>();
		stores.set(name, store);
		return {
			match: async (request: string | { url: string }, options?: { ignoreSearch?: boolean }) => {
				const wanted = url(request);
				const key = [...store.keys()].find((address) =>
					options?.ignoreSearch ? bare(address) === bare(wanted) : address === wanted
				);
				return key ? store.get(key)?.clone() : undefined;
			},
			put: async (request: string | { url: string }, response: Response) =>
				void store.set(url(request), response),
			keys: async () => [...store.keys()].map((address) => ({ url: address })),
			delete: async (request: string | { url: string }) => store.delete(url(request)),
			addAll: async (paths: string[]) => {
				for (const path of paths) store.set(url(path), new Response(`file ${path}`));
			}
		};
	};
	const page = (text: string, day = new Date().toUTCString()) =>
		new Response(text, { headers: { date: day } });

	/** Sends an event to the worker and waits for everything it started. */
	async function send(type: string, event: Record<string, unknown>) {
		const work: Promise<unknown>[] = [];
		let answer: Promise<Response> | undefined;
		handlers[type]({
			...event,
			waitUntil: (promise: Promise<unknown>) => work.push(promise),
			respondWith: (promise: Promise<Response>) => (answer = promise)
		});
		const response = await answer;
		const text = response && response.type !== 'error' ? await response.text() : response?.type;
		await Promise.all(work);
		return text;
	}
	const visit = (path: string) =>
		send('fetch', { request: { url: url(path), method: 'GET', mode: 'navigate' } });
	const load = (path: string) =>
		send('fetch', { request: { url: url(path), method: 'GET', mode: 'cors' } });
	const kept = () => [...(stores.get(PAGES)?.keys() ?? [])].map((key) => key.slice(17));

	beforeAll(async () => {
		const replace = (name: string, value: unknown) => {
			saved[name] = Object.getOwnPropertyDescriptor(globalThis, name);
			Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
		};
		replace('location', at('/service-worker.js'));
		replace('caches', {
			open: async (name: string) => open(name),
			keys: async () => [...stores.keys()],
			match: async (request: string) => {
				for (const name of stores.keys()) {
					const found = await open(name).match(request);
					if (found) return found;
				}
			}
		});
		replace('fetch', async (request: string | { url: string }) => {
			const path = url(request).slice(17);
			asked.push(path);
			if (!network) throw new TypeError('Failed to fetch');
			return network(path);
		});
		replace('skipWaiting', async () => {});
		replace('addEventListener', (type: string, handler: Handler) => (handlers[type] = handler));
		await import('../../frontend/src/service-worker.js');
	});
	afterAll(() => {
		for (const [name, descriptor] of Object.entries(saved)) {
			if (descriptor) Object.defineProperty(globalThis, name, descriptor as PropertyDescriptor);
			else Reflect.deleteProperty(globalThis, name);
		}
	});
	beforeEach(async () => {
		stores.clear();
		asked = [];
		network = (path) => page(`page ${path}`);
		await send('install', {});
	});

	test('keeps public pages and gives them back without a connection', async () => {
		expect(await visit('/docs/plans?q=max')).toBe('page /docs/plans?q=max');
		expect(await visit('/newsmix')).toBe('page /newsmix');
		expect(kept()).toEqual(['/docs/plans']);
		network = null;
		expect(await visit('/docs/plans')).toBe('page /docs/plans?q=max');
	});

	test('says so when a page is not there, instead of showing another one', async () => {
		await visit('/');
		network = null;
		expect(await visit('/newsmix')).toBe('file /offline.html');
		expect(await visit('/docs/maps')).toBe('file /offline.html');
		expect(await visit('/?source=home')).toBe('page /');
	});

	test('an error of the server is shown and never kept', async () => {
		network = () => new Response('broken', { status: 500 });
		expect(await visit('/docs/plans')).toBe('broken');
		expect(kept()).toEqual([]);
	});

	test('a page with a query is found under it first', async () => {
		await visit('/newsmix/stats?range=7d');
		await visit('/newsmix/stats?range=90d');
		network = null;
		expect(await visit('/newsmix/stats?range=90d')).toBe('page /newsmix/stats?range=90d');
		expect(await visit('/newsmix/stats?range=1y')).toBe('page /newsmix/stats?range=7d');
	});

	test('a slow connection does not hold up a page that is here already', async () => {
		await visit('/docs/plans');
		const timeout = globalThis.setTimeout;
		// The four seconds of patience, without waiting for them.
		globalThis.setTimeout = ((run: () => void) => timeout(run, 0)) as typeof setTimeout;
		let arrive = () => {};
		const late = new Promise<void>((resolve) => (arrive = resolve));
		const quick = globalThis.fetch;
		globalThis.fetch = (async () => {
			await late;
			return page('newer');
		}) as unknown as typeof fetch;
		try {
			const first = visit('/docs/plans');
			await new Promise((resolve) => timeout(resolve, 5));
			arrive();
			expect(await first).toBe('page /docs/plans');
			// The late answer still replaces the copy.
			network = null;
			globalThis.fetch = quick;
			expect(await visit('/docs/plans')).toBe('newer');
		} finally {
			globalThis.fetch = quick;
			globalThis.setTimeout = timeout;
		}
	});

	test('what the app loads between pages is kept too', async () => {
		await load('/docs/plans/__data.json?x-sveltekit-invalidated=01');
		await load('/newsmix/channel/42/__data.json?x-sveltekit-invalidated=001');
		expect(kept()).toEqual(['/docs/plans/__data.json']);
		network = null;
		expect(await load('/docs/plans/__data.json?x-sveltekit-invalidated=11')).toBe(
			'page /docs/plans/__data.json?x-sveltekit-invalidated=01'
		);
		expect(await load('/docs/maps/__data.json')).toBe('error');
	});

	test('a page opened inside the app is fetched once a day at most', async () => {
		await send('message', { data: { keep: '/docs/plans' } });
		await send('message', { data: { keep: '/docs/plans' } });
		await send('message', { data: { keep: '/profile' } });
		await send('message', { data: { keep: '/newsmix/stats' } });
		await send('message', { data: null });
		expect(asked).toEqual(['/docs/plans']);
		expect(kept()).toEqual(['/docs/plans']);

		await open(PAGES).put('/docs/plans', page('old', 'Mon, 01 Jan 2024 00:00:00 GMT'));
		await send('message', { data: { keep: '/docs/plans' } });
		expect(asked).toEqual(['/docs/plans', '/docs/plans']);
	});

	test('signing in or out removes the copies that carry a name', async () => {
		for (const path of ['/docs/plans', '/about', '/newsmix/stats?range=7d', '/pricing']) {
			await visit(path);
		}
		await load('/intel/UA/__data.json');
		expect(await visit('/auth/logout')).toBeUndefined();
		expect(kept()).toEqual(['/docs/plans']);
	});
});
