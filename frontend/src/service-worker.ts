/** MilitärNews app shell. Bump VERSION whenever the precache list changes.
 *
 * SvelteKit bundles this file and serves it at /service-worker.js (and
 * registers it in production). It is checked with the webworker lib through
 * tsconfig.worker.json, separately from the app.
 */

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
// Only public, non-personal pages may be stored for offline use.
const PUBLIC_PAGE =
	/^\/(?:|about(?:\/|$)|legal(?:\/|$)|docs(?:\/|$)|changelog|settings|login|pricing|tools|brand|newsmix\/stats$)/;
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
	if (url.pathname.startsWith('/api/') || url.pathname.includes('/auth/')) return;

	if (request.mode === 'navigate') {
		event.respondWith(
			fetch(request)
				.then(async (response) => {
					if (response.ok && PUBLIC_PAGE.test(url.pathname)) {
						const cache = await caches.open(PAGE_CACHE);
						cache.put(request, response.clone());
					}
					return response;
				})
				.catch(async () => {
					const cache = await caches.open(PAGE_CACHE);
					return (
						(await cache.match(request)) ||
						(await cache.match('/')) ||
						(await caches.match('/offline.html')) ||
						Response.error()
					);
				})
		);
		return;
	}

	if (IMMUTABLE.test(url.pathname)) {
		event.respondWith(cacheFirst(request));
		return;
	}
	if (STATIC_PATH.test(url.pathname)) event.respondWith(staleWhileRevalidate(request));
});
