/** MilitärNews app shell. Bump VERSION whenever the precache list changes.
 *
 * SvelteKit bundles this file and serves it at /service-worker.js (and
 * registers it in production). It is checked with the webworker lib through
 * tsconfig.worker.json, separately from the app.
 */

import { isPageData, keeping, keyOf, pageOf } from './lib/offline.js';

const worker = self as unknown as ServiceWorkerGlobalScope;

const VERSION = 'mn-sv-v5';
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
// Pages are not precached: they change with every deploy, and a cached home page
// kept showing an old layout. Navigations are network-first and only fall back
// to the page cache (or the offline page) when offline.
// The 512 px icon is only referenced by the manifest (which the browser reads
// when installing), so it is not precached: 190 kB nobody needs offline.
const SHELL = ['/offline.html', '/manifest.json', '/favicon.png', '/icon-192.png', '/icon.svg'];
// Which pages may be stored is decided in lib/offline.ts.
/** With a copy at hand, nobody has to wait longer than this for a slow connection. */
const PATIENCE_MS = 4000;
/** A copy younger than this is not fetched again only because the reader came back to it. */
const FRESH_MS = 24 * 60 * 60 * 1000;
// Hashed build output never changes, so it is served cache-first. `_app/version.json`
// is not hashed and must always come from the network, or new deploys go unnoticed.
const IMMUTABLE = /^\/_app\/immutable\//;
const STATIC_PATH =
	/^\/(?:fonts\/|img\/|favicon\.png|icon(?:-[0-9]+)?\.(?:png|svg)|manifest\.json)/;

worker.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(STATIC_CACHE)
			.then((cache) => cache.addAll(SHELL))
			.then(() => worker.skipWaiting())
	);
});

worker.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key !== STATIC_CACHE && key !== PAGE_CACHE)
						.map((key) => caches.delete(key))
				)
			)
			.then(() => worker.clients.claim())
	);
});

async function cacheFirst(request: Request): Promise<Response> {
	const cache = await caches.open(STATIC_CACHE);
	const cached = await cache.match(request);
	if (cached) return cached;
	const response = await fetch(request);
	if (response.ok && response.type === 'basic') cache.put(request, response.clone());
	return response;
}

async function staleWhileRevalidate(request: Request): Promise<Response> {
	const cache = await caches.open(STATIC_CACHE);
	const cached = await cache.match(request);
	const update = fetch(request)
		.then((response) => {
			if (response.ok && response.type === 'basic') cache.put(request, response.clone());
			return response;
		})
		.catch(() => null);
	return cached || (await update) || Response.error();
}

/** The copy filed under `key`, or the same page with another query when that is all there is. */
async function copyOf(key: string): Promise<Response | undefined> {
	const cache = await caches.open(PAGE_CACHE);
	return (
		(await cache.match(key, { ignoreVary: true })) ??
		(await cache.match(key, { ignoreSearch: true, ignoreVary: true }))
	);
}

/** The answer to a request for a page or its data, kept for later when that is allowed.
 *  Without a connection the copy answers; `undefined` when there is none. */
async function latest(event: FetchEvent, key: string | null): Promise<Response | undefined> {
	const network = fetch(event.request);
	// Comes before anybody reads the answer, so that there is still something to copy.
	const filed = network.then(async (response) => {
		if (!key || !response.ok) return;
		const copy = response.clone();
		await (await caches.open(PAGE_CACHE)).put(key, copy);
	});
	event.waitUntil(filed.catch(() => {}));

	const copy = key ? await copyOf(key) : undefined;
	const answer = network.catch(() => copy);
	// A built page is the same for everybody, so a copy is as good as a late answer.
	if (!copy || keeping(pageOf(new URL(event.request.url).pathname)) !== 'built') return answer;
	return Promise.race([
		answer,
		new Promise<Response>((resolve) => setTimeout(() => resolve(copy), PATIENCE_MS))
	]);
}

/** Moving around inside the app loads data, not pages. The app reports what was opened, so that
 *  it can be opened again from outside: from the home screen, a link or after a reload. */
async function keepPage(path: string): Promise<void> {
	const { connection } = navigator as WorkerNavigator & { connection?: { saveData?: boolean } };
	if (keeping(path) !== 'built' || connection?.saveData) return;
	const kept = Date.parse((await copyOf(path))?.headers.get('date') ?? '');
	if (Date.now() - kept < FRESH_MS) return;
	const response = await fetch(path, { priority: 'low' });
	if (response.ok && !response.redirected) {
		await (await caches.open(PAGE_CACHE)).put(path, response);
	}
}

/** Rendered copies carry the name of whoever was signed in. */
async function forgetRendered(): Promise<void> {
	const cache = await caches.open(PAGE_CACHE);
	const requests = await cache.keys();
	await Promise.all(
		requests
			.filter(({ url }) => keeping(pageOf(new URL(url).pathname)) !== 'built')
			.map((request) => cache.delete(request))
	);
}

worker.addEventListener('message', (event) => {
	const { keep } = (event.data ?? {}) as { keep?: unknown };
	if (typeof keep === 'string') event.waitUntil(keepPage(keep).catch(() => {}));
});

worker.addEventListener('push', (event) => {
	let payload: { title?: string; body?: string; url?: string; tag?: string } = {};
	try {
		payload = event.data ? (event.data.json() as typeof payload) : {};
	} catch {
		// A push without a JSON body still shows a plain notification.
	}
	event.waitUntil(
		worker.registration.showNotification(payload.title || 'MilitärNews', {
			body: payload.body || '',
			icon: '/icon-192.png',
			badge: '/favicon.png',
			data: { url: payload.url || '/profile' },
			tag: payload.tag || 'mn-sv'
		})
	);
});

worker.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const data = event.notification.data as { url?: string } | null;
	const url = data?.url || '/profile';
	event.waitUntil(
		worker.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
			const existing = windows.find(
				(window) => new URL(window.url).pathname === new URL(url, worker.location.origin).pathname
			);
			if (existing) return existing.focus();
			return worker.clients.openWindow(url);
		})
	);
});

worker.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== worker.location.origin) return;

	// Never intercept API or auth traffic: sessions and telemetry stay online-only.
	if (url.pathname.startsWith('/auth/')) event.waitUntil(forgetRendered());
	if (url.pathname.startsWith('/api/') || url.pathname.includes('/auth/')) return;

	const key = keyOf(url);
	if (request.mode === 'navigate') {
		event.respondWith(
			latest(event, key).then(
				async (page) => page ?? (await caches.match('/offline.html')) ?? Response.error()
			)
		);
		return;
	}
	if (key && isPageData(url.pathname)) {
		event.respondWith(latest(event, key).then((data) => data ?? Response.error()));
		return;
	}

	if (IMMUTABLE.test(url.pathname)) {
		event.respondWith(cacheFirst(request));
		return;
	}
	if (STATIC_PATH.test(url.pathname)) event.respondWith(staleWhileRevalidate(request));
});
