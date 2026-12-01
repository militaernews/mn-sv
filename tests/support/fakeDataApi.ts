/** A fake data API for frontend tests.
 *
 * The site only reaches data over HTTP (`API_BASE_URL`), so frontend and
 * server-layer tests run against this stub instead of a database, and the Rust
 * backend is tested on its own. Responses use the backend's lower-case column
 * names, exactly like the real endpoints.
 */

export const NEWSMIX_SOURCES = [
	{
		channelid: 42,
		channelname: 'Front Report',
		displayname: 'Front Report',
		username: 'frontreport',
		bias: 'Ukraine',
		language: 'English',
		invite: null,
		avatarfileid: null,
		description: 'Daily front-line summaries.',
		rating: 7,
		isactive: true,
		isspread: false,
		destination: 3,
		destinationname: 'Secret Destination',
		apiid: 9,
		accountname: 'Collector Account Nine'
	},
	{
		channelid: 43,
		channelname: 'Map Watch',
		displayname: null,
		username: 'mapwatch',
		bias: 'Ukraine',
		language: 'German',
		invite: null,
		avatarfileid: null,
		description: null,
		rating: 3,
		isactive: true,
		isspread: true,
		destination: 3,
		destinationname: 'Secret Destination',
		apiid: 9,
		accountname: 'Collector Account Nine'
	}
];

/** A long tail of generated channels, so list tests cover pagination and
 * filtering at a realistic size. Regions cycle through three flags, languages
 * through two, and post counts grow with the number. */
export const BULK_REGIONS = ['🇺🇦', '🇷🇺', '🇬🇧'] as const;
export const BULK_LANGUAGES = ['English', 'Russian'] as const;
export const NEWSMIX_BULK = Array.from({ length: 240 }, (_, i) => {
	const n = String(i + 1).padStart(3, '0');
	return {
		channelid: 1000 + i,
		channelname: `Bulk Channel ${n}`,
		displayname: null,
		username: `bulk_${n}`,
		bias: BULK_REGIONS[i % BULK_REGIONS.length],
		language: BULK_LANGUAGES[i % BULK_LANGUAGES.length],
		invite: null,
		avatarfileid: null,
		description: i % 10 === 0 ? 'Artillery roundup' : null,
		rating: null,
		isactive: true,
		isspread: false,
		destination: null,
		destinationname: null,
		apiid: null,
		accountname: null
	};
});

const ALL_SOURCES = [...NEWSMIX_SOURCES, ...NEWSMIX_BULK];

type Handler = (url: URL, request: Request) => Response | Promise<Response> | undefined;

function newsmix(url: URL): Response | undefined {
	const query = url.searchParams;
	switch (url.pathname) {
		case '/newsmix/sources': {
			const id = Number(query.get('id') ?? 0);
			const name = (query.get('name') ?? '').toLowerCase();
			return Response.json({
				sources: ALL_SOURCES.filter(
					(row) =>
						(!id || row.channelid === id) && (!name || row.channelname.toLowerCase().includes(name))
				)
			});
		}
		case '/newsmix/network':
			return Response.json({
				channels: ALL_SOURCES,
				edges: [{ citingid: 43, citedid: 42, weight: 5 }],
				stats: ALL_SOURCES.map((row) => ({
					channelid: row.channelid,
					posts: row.channelid >= 1000 ? row.channelid - 999 : 10
				}))
			});
		case '/newsmix/submissions':
		case '/newsmix/pending':
			return Response.json({ creations: [], edits: [] });
		case '/newsmix/files':
			return Response.json({ files: [] });
		case '/newsmix/bloats':
			return Response.json({ patterns: [] });
		case '/newsmix/destinations':
			return Response.json({ destinations: [] });
		case '/newsmix/user':
		case '/newsmix/session':
			return Response.json({ user: null, session: null });
	}
	return undefined;
}

/** Read-only account data the profile shows: no usage and no invites yet. */
function account(url: URL, request: Request): Response | undefined {
	if (request.method !== 'GET') return undefined;
	switch (url.pathname) {
		case '/usage':
			return Response.json({ used: 0, exported: 0, usedAt: [] });
		case '/referrals':
			return Response.json({ invited: 0, converted: 0 });
	}
	return undefined;
}

/** Site settings (`/setting`), kept in memory like the backend's `mn_settings` table. */
export function settingsHandler(store = new Map<string, unknown>()) {
	const KEYS = ['chart_watermark'];
	return async (url: URL, request: Request): Promise<Response | undefined> => {
		if (url.pathname !== '/setting') return undefined;
		if (request.method === 'GET') {
			const key = url.searchParams.get('key') ?? '';
			if (!KEYS.includes(key)) return Response.json({ error: 'unknown setting' }, { status: 400 });
			return Response.json({
				key,
				value: store.get(key) ?? null,
				updatedAt: store.has(key) ? 1 : null
			});
		}
		if (request.method === 'POST') {
			const body = (await request.json().catch(() => ({}))) as { key?: string; value?: unknown };
			if (!KEYS.includes(body.key ?? '') || !body.value || typeof body.value !== 'object')
				return Response.json({ error: 'invalid setting' }, { status: 400 });
			store.set(body.key!, body.value);
			return Response.json({ ok: true });
		}
		return undefined;
	};
}

/** Start the stub on `port`; `extra` handles anything a test needs beyond Newsmix, account data and settings. */
export function startFakeDataApi(port: number, extra?: Handler) {
	const settings = settingsHandler();
	return Bun.serve({
		port,
		hostname: '127.0.0.1',
		async fetch(request) {
			const url = new URL(request.url);
			return (
				(await extra?.(url, request)) ??
				(await settings(url, request)) ??
				newsmix(url) ??
				account(url, request) ??
				new Response('not found', { status: 404 })
			);
		}
	});
}
