/** A fake data API for frontend tests and the dev sandbox.
 *
 * The site only reaches data over HTTP (`API_BASE_URL`), so frontend and
 * server-layer tests run against this stub instead of a database, and the Rust
 * backend is tested on its own. Responses use the backend's lower-case column
 * names, exactly like the real endpoints.
 *
 * Beyond the fixed Newsmix fixtures it behaves like a small stateful backend:
 * favourites and telemetry events are stored, every request is recorded, and a
 * test can override or fail single paths. `bun run dev:mock` starts it next to a
 * signed-in dev server for browsing.
 *
 * To see a page with a failing or different service while browsing, tell the running fake:
 * `curl -d '{"path":"/health","status":503,"times":3}' localhost:6100/_mock` (with `json`
 * instead of `status` for an answer of your own).
 */
import { adminAnswer, nameOf, startAdmin, startGifts, type AdminState } from './fakeAdminApi.js';

export const NEWSMIX_SOURCES = [
	{
		channelid: 42,
		channelname: 'Front Report',
		displayname: 'Front Report',
		username: 'frontreport',
		bias: 'UA',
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
		bias: 'UA',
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
export const BULK_REGIONS = ['UA', 'RU', 'GB'] as const;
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

export interface RecordedRequest {
	method: string;
	path: string;
	query: Record<string, string>;
	/** Parsed JSON body, when the request had one. */
	body?: unknown;
}

export interface RecordedEvent {
	uid?: number;
	role?: string;
	kind: string;
	target?: string;
	at?: number;
}

/** Mutable state a running fake keeps, so tests can inspect and reset it. */
export interface FakeState {
	/** Accounts deleted through /account/delete, for assertions. */
	deletedAccounts?: { subject?: string; userId?: string; uid?: number }[];
	/** Channel ids saved per user id. */
	favorites: Map<string, Set<number>>;
	/** Telemetry events the app recorded, oldest first. */
	events: RecordedEvent[];
	/** AI provider keys per `subject:provider`, as the backend stores them. */
	aiKeys: Map<string, FakeAiKey>;
	/** Gift codes by code, with their claims. */
	gifts: Map<string, FakeGift>;
	/** Display identity stored per uid: first name and optional username. */
	profiles: Map<number, { firstName: string; username: string | null }>;
	/** Short links, newest first. */
	links: FakeLink[];
	/** Roles, invites and collector sources, which the admin console changes. */
	admin: AdminState;
}

/** One short link. Everybody who asks sees all of them as their own. */
export interface FakeLink {
	id: number;
	target: string;
	title: string;
	createdAt: number;
}

const startLinks = (): FakeLink[] => [
	{ id: 2, target: 'https://example.com/b', title: 'Frontline map', createdAt: 1_797_800_000_000 },
	{
		id: 1,
		target: 'https://example.com/a',
		title: 'Ukraine briefing',
		createdAt: 1_797_000_000_000
	}
];

/** One gift code: its definition and who claimed it. */
export interface FakeGift {
	code: string;
	kind: string;
	days: number;
	/** Claim limit; 0 = unlimited. */
	maxUses: number;
	validFrom: number | null;
	validUntil: number | null;
	createdAt: number;
	claims: { uid: string; at: number }[];
}

/** One stored AI key: opaque ciphertext plus the masked hint. */
export interface FakeAiKey {
	provider: string;
	key: string;
	hint: string;
	model: string;
	createdAt: number;
	updatedAt: number;
	lastUsedAt: number | null;
}

export type Handler = (url: URL, request: Request) => Response | Promise<Response> | undefined;

export interface FakeDataApi {
	port: number;
	url: string;
	state: FakeState;
	/** Every request the site sent, oldest first. */
	requests: RecordedRequest[];
	/** Answer `path` with `handler` for the next `times` requests (default: once). */
	override(path: string, handler: Handler, times?: number): void;
	/** Answer `path` with a bare `status` for the next `times` requests (default: once). */
	fail(path: string, status?: number, times?: number): void;
	/** Forget recorded requests, overrides and state changes. */
	reset(): void;
	stop(force?: boolean): void;
}

const jsonBody = async (request: Request): Promise<unknown> => {
	if (request.method === 'GET' || request.method === 'HEAD' || !request.body) return undefined;
	const copy = request.clone();
	return copy.json().catch(() => undefined);
};

/** Fixed Newsmix fixtures, plus the parts that change state. */
function newsmix(url: URL, state: FakeState): Response | undefined {
	const query = url.searchParams;
	switch (url.pathname) {
		case '/newsmix/sources': {
			const id = Number(query.get('id') ?? 0);
			const name = (query.get('name') ?? '').toLowerCase();
			const bias = query.get('bias') ?? '';
			const active = query.get('active');
			return Response.json({
				sources: ALL_SOURCES.filter(
					(row) =>
						(!id || row.channelid === id) &&
						(!name || row.channelname.toLowerCase().includes(name)) &&
						(!bias || String(row.bias ?? '').includes(bias)) &&
						(active !== 'true' || row.isactive)
				)
			});
		}
		case '/newsmix/country-posts':
			return Response.json({
				region: 'UA',
				flag: '🇺🇦',
				days: 7,
				posts: [
					{
						channelId: 42,
						messageId: 501,
						postedAt: 1_797_400_000,
						text: 'Mehrere Explosionen in der Nacht, Angriffe auf die Energieinfrastruktur werden gemeldet.',
						name: 'Front Report',
						username: 'frontreport'
					},
					{
						channelId: 43,
						messageId: 502,
						postedAt: 1_797_300_000,
						text: 'Evakuierungen im Osten laufen, die Lage bleibt angespannt.',
						name: 'Map Watch',
						username: 'mapwatch'
					}
				]
			});
		case '/newsmix/network':
			return Response.json({
				channels: ALL_SOURCES,
				edges: [{ citingid: 43, citedid: 42, weight: 5 }],
				stats: ALL_SOURCES.map((row) => ({
					channelid: row.channelid,
					posts: row.channelid >= 1000 ? row.channelid - 999 : 10
				})),
				signals: [
					{
						channelId: 42,
						posts: 40,
						corroborated: 22,
						sourced: 10,
						windowDays: 14,
						computedAt: 1_790_000_000,
						subscribers: 12_000,
						postsPerDay: 6.5,
						forwardShare: 0.2,
						lastPostAt: 1_790_000_000,
						createdAt: 1_600_000_000,
						inviteLink: null,
						inviteFetchedAt: null
					}
				]
			});
		case '/newsmix/overview': {
			const day = Math.floor(Date.now() / 86_400_000) * 86_400;
			return Response.json({
				sources: { total: ALL_SOURCES.length, active: 2, regions: 1, rated: 0 },
				regions: [
					{
						region: 'UA',
						sources: 2,
						posts: 84,
						active: 2,
						weeks: [18, 26, 22, 18],
						headlines: [
							{
								text: 'Air defence engaged over the capital overnight.',
								at: day - 3600,
								channel: 'Newsmix Ukraine'
							},
							{
								text: 'Rail link to the west reopened after repairs.',
								at: day - 7200,
								channel: 'Front Report'
							},
							{
								text: 'Grain exports resume from the southern ports.',
								at: day - 10_800,
								channel: 'Newsmix Ukraine'
							}
						]
					},
					...otherRegions()
				],
				languages: [
					{ language: 'uk', sources: 96 },
					{ language: 'ru', sources: 71 },
					{ language: 'en', sources: 58 },
					{ language: 'de', sources: 24 },
					{ language: 'he', sources: 11 },
					{ language: 'ar', sources: 9 },
					{ language: 'pl', sources: 6 },
					{ language: 'fr', sources: 4 }
				],
				categories: [
					{ category: 'news', sources: 120 },
					{ category: 'osint', sources: 77 },
					{ category: 'military', sources: 41 },
					{ category: '', sources: 12 }
				],
				posts: { total: 120, forwarded: 12 },
				reach: { profiled: 2, subscribers: 54_321, forwardShare: 0.25 },
				daily: Array.from({ length: 30 }, (_, i) => {
					const posts = i === 29 ? 640 : 1500 + ((i * 7919) % 900) - (i % 7 > 4 ? 600 : 0);
					return { day: day - (29 - i) * 86_400, posts, forwards: Math.round(posts * 0.3) };
				}),
				hourly: Array.from({ length: 24 }, (_, i) => {
					const hour = Math.floor(Date.now() / 3_600_000) * 3_600 - (24 - i) * 3_600;
					return { hour, posts: (i * 7) % 11, forwards: (i * 3) % 4 };
				}),
				feeds: [{ channelId: 7, name: 'Newsmix Ukraine', posts: 12, sources: 2 }],
				topRecent: [{ channelId: 42, name: 'Alpha', username: 'alpha', bias: '🇺🇦', posts: 20 }],
				topAll: [{ channelId: 42, name: 'Alpha', username: 'alpha', bias: '🇺🇦', posts: 90 }],
				untracked: [
					{
						channelId: 900,
						username: 'outsider',
						title: 'Outside Channel',
						forwards: 9,
						mentions: 2,
						sources: 2
					}
				],
				citations: { links: 1, mentions: 5, cited: 1 },
				subscribers: {
					newsmix_ukraine: [
						[day - 86_400, 1000],
						[day, 1010]
					]
				}
			});
		}
		case '/newsmix/stories': {
			const day = Math.floor(Date.now() / 86_400_000) * 86_400;
			return Response.json({
				stories: [
					{
						title: 'Air defence engaged over the capital overnight.',
						firstAt: day - 3600,
						lastAt: day - 1800,
						channels: [
							{
								channelId: 42,
								name: 'Front Report',
								username: 'frontreport',
								bias: 'UA',
								messageId: 777,
								postedAt: day - 3600
							},
							{
								channelId: 43,
								name: 'Map Watch',
								username: null,
								bias: 'UA',
								messageId: 888,
								postedAt: day - 1800
							}
						]
					},
					story('Freight train derails near the border, nobody hurt.', 95, [
						['Rzeczy Pilne', 'PL', 0],
						['Front Report', 'UA', 7],
						['Lagebericht', 'DE', 16],
						['Baltic Watch', 'LT', 41],
						['Map Watch', 'UA', 58],
						['Alpine Desk', 'AT', 73]
					]),
					story('Ceasefire talks to continue on Thursday, mediators say.', 210, [
						['Levant Wire', 'IL', 0],
						['Cairo Desk', 'EG', 4],
						['Lagebericht', 'DE', 31]
					])
				],
				reports: 214
			});
		}
		case '/newsmix/engagement': {
			const channelId = Number(url.searchParams.get('channelId') || 0);
			const day = Math.floor(Date.now() / 86_400_000) * 86_400;
			const figure = { posts: 12, err: 12, err24: 8, er: 2.5 };
			const previous = { posts: 10, err: 10, err24: 7, er: 2.1 };
			if (channelId) {
				return Response.json({
					channelId,
					days: 3,
					series: [3, 2, 1].map((back, i) => ({
						day: day - back * 86_400,
						posts: 4 + i,
						viewed: 4 + i,
						views: 400 + i * 100,
						interactions: 20 + i * 5,
						sampled24: 3,
						views24: 300 + i * 40,
						subscribers: 12_000 + i * 100
					})),
					since: day - 3 * 86_400,
					since24: day - 2 * 86_400,
					summary: {
						week: { current: figure, previous },
						month: { current: figure, previous }
					}
				});
			}
			return Response.json({
				days: 3,
				channels: [
					{
						channelId: 42,
						name: 'Alpha',
						username: 'alpha',
						bias: '🇺🇦',
						subscribers: 12_000,
						...figure
					},
					{
						channelId: 43,
						name: 'Beta',
						username: 'beta',
						bias: '🇩🇪',
						subscribers: 8_000,
						err: 6,
						err24: 4,
						er: 1.2
					},
					{
						channelId: 44,
						name: 'Gamma',
						username: 'gamma',
						bias: '🇬🇧',
						subscribers: 5_000,
						err: 3,
						err24: 2,
						er: 0.6
					}
				]
			});
		}
		case '/newsmix/corpus':
			return Response.json({
				corpus: {
					channels: 242,
					active: 2,
					texts: 120_480,
					languages: 6,
					readings: 310_220,
					citations: 41,
					first_post: 1_446_240_854,
					last_post: 1_797_000_000
				}
			});
		case '/newsmix/talking-points':
			return Response.json({
				region: (url.searchParams.get('region') ?? 'UA').toUpperCase(),
				today: {
					posts: 12,
					words: [
						{ word: 'drone', count: 5 },
						{ word: 'attack', count: 4 },
						{ word: 'defence', count: 3 }
					]
				},
				week: {
					posts: 84,
					words: [
						{ word: 'frontline', count: 21 },
						{ word: 'drone', count: 18 },
						{ word: 'sanctions', count: 9 },
						{ word: 'grain', count: 6 }
					]
				}
			});
		case '/newsmix/words':
			return Response.json({
				words: [
					{ word: 'ukraine', count: 42, en: 'Ukraine' },
					{ word: 'drone', count: 31 },
					{ word: 'russia', count: 27 },
					{ word: 'missile', count: 19 },
					{ word: 'frontline', count: 14 },
					{ word: 'sanctions', count: 9 }
				],
				posts: 320
			});
		case '/newsmix/history': {
			// A window gets a few recent buckets of its own unit; all time the fixed months.
			const step = { '24h': 3_600, '7d': 86_400, '30d': 86_400, '1y': 7 * 86_400 }[
				query.get('range') ?? ''
			];
			if (step) {
				const now = Math.floor(Date.now() / 1000);
				const unit = step === 7 * 86_400 ? 86_400 : step;
				const latest = Math.floor(now / unit) * unit;
				// Weeks start on Monday, like date_trunc('week').
				const end = step === 7 * 86_400 ? latest - ((latest / 86_400 + 3) % 7) * 86_400 : latest;
				return Response.json({
					months: Array.from({ length: 6 }, (_, i) => ({
						month: end - i * 2 * step,
						posts: 4 + i * 3,
						media: { text: 2 + i, image: 1 + i, video: 1 + i, gif: 0 }
					}))
				});
			}
			return Response.json({
				months: [
					{ month: 1704067200, posts: 8, media: { text: 5, image: 2, video: 1 } },
					{ month: 1706745600, posts: 14, media: { text: 7, image: 4, video: 3 } },
					{ month: 1709251200, posts: 11, media: { text: 9, image: 2, video: 0 } },
					{ month: 1711929600, posts: 22, media: { text: 10, image: 6, video: 6 } },
					{ month: 1714521600, posts: 17, media: { text: 8, image: 8, video: 1 } },
					{ month: 1717200000, posts: 26, media: { text: 12, image: 7, video: 4, gif: 3 } }
				]
			});
		}
		case '/newsmix/post-events':
			return Response.json({
				events: [
					{
						channelId: 42,
						messageId: 1201,
						kind: 'edit',
						text: 'Air defence engaged over the capital overnight. Correction: it was a drone, not a missile.',
						at: 1717500000
					},
					{
						channelId: 42,
						messageId: 1188,
						kind: 'delete',
						text: 'Rail link to the west reopened after repairs.',
						at: 1717480000
					}
				]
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
		case '/favorites': {
			const userId = query.get('userId') ?? '';
			return Response.json({ ids: [...(state.favorites.get(userId) ?? [])] });
		}
	}
	return undefined;
}

/** The gift shape the site's data client reads. */
const giftJson = (gift: FakeGift) => ({
	code: gift.code,
	kind: gift.kind,
	days: gift.days,
	maxUses: gift.maxUses,
	validFrom: gift.validFrom,
	validUntil: gift.validUntil,
	createdAt: gift.createdAt,
	uses: gift.claims.length,
	lastClaimAt: gift.claims.at(-1)?.at ?? null
});

/** Read and write endpoints that change the fake's state. */
async function stateful(
	url: URL,
	request: Request,
	state: FakeState,
	body: unknown
): Promise<Response | undefined> {
	switch (`${request.method} ${url.pathname}`) {
		case 'POST /event': {
			const event = (body ?? {}) as RecordedEvent;
			if (typeof event.kind === 'string') state.events.push(event);
			return Response.json({ ok: true });
		}
		case 'POST /favorite':
		case 'DELETE /favorite': {
			const { userId, channelId } = (body ?? {}) as { userId?: string; channelId?: number };
			if (!userId || !Number.isFinite(Number(channelId))) {
				return Response.json({ error: 'userId and channelId are required' }, { status: 400 });
			}
			const ids = state.favorites.get(userId) ?? new Set<number>();
			if (request.method === 'POST') ids.add(Number(channelId));
			else ids.delete(Number(channelId));
			state.favorites.set(userId, ids);
			return Response.json({ ok: true });
		}
		case 'POST /usage':
			return Response.json({ ok: true });
		case 'POST /user/profile': {
			const input = (body ?? {}) as {
				uid?: number;
				firstName?: string;
				username?: string | null;
			};
			if (!input.uid || input.uid <= 0) {
				return Response.json({ error: 'invalid uid' }, { status: 400 });
			}
			state.profiles.set(Number(input.uid), {
				firstName: String(input.firstName ?? ''),
				username: input.username ?? null
			});
			return Response.json({ ok: true });
		}
		case 'POST /referrals':
			return Response.json({ ok: true });
		case 'POST /newsmix/source':
		case 'PATCH /newsmix/source':
		case 'POST /newsmix/file':
		case 'DELETE /newsmix/file':
		case 'POST /newsmix/pending-creation':
		case 'PATCH /newsmix/pending-creation':
		case 'DELETE /newsmix/pending-creation':
		case 'POST /newsmix/pending-edit':
		case 'PATCH /newsmix/pending-edit':
		case 'DELETE /newsmix/pending-edit':
		case 'POST /push':
		case 'DELETE /push':
		case 'POST /editor-invite/redeem':
			return Response.json({ ok: true });
		case 'POST /gift/create': {
			const input = (body ?? {}) as Record<string, unknown>;
			const code = String(input.code ?? '');
			if (!code) return Response.json({ error: 'missing code' }, { status: 400 });
			const previous = state.gifts.get(code);
			state.gifts.set(code, {
				code,
				kind: String(input.kind ?? 'pro'),
				days: Number(input.days ?? 1),
				maxUses: Number(input.maxUses ?? 1),
				validFrom: (input.validFrom as number | null) ?? null,
				validUntil: (input.validUntil as number | null) ?? null,
				createdAt: previous?.createdAt ?? Date.now(),
				claims: previous?.claims ?? []
			});
			return Response.json({ ok: true });
		}
		case 'POST /gift/update': {
			const input = (body ?? {}) as Record<string, unknown>;
			const gift = state.gifts.get(String(input.code ?? ''));
			if (!gift) return Response.json({ error: 'not found' }, { status: 404 });
			Object.assign(gift, {
				kind: String(input.kind ?? gift.kind),
				days: Number(input.days ?? gift.days),
				maxUses: Number(input.maxUses ?? gift.maxUses),
				validFrom: (input.validFrom as number | null) ?? null,
				validUntil: (input.validUntil as number | null) ?? null
			});
			return Response.json({ ok: true });
		}
		case 'GET /gift': {
			const gift = state.gifts.get(url.searchParams.get('code') ?? '');
			return gift
				? Response.json(giftJson(gift))
				: Response.json({ error: 'not found' }, { status: 404 });
		}
		case 'GET /gifts': {
			const q = (url.searchParams.get('q') ?? '').toLowerCase();
			const gifts = [...state.gifts.values()]
				.filter((gift) => !q || gift.code.toLowerCase().includes(q))
				.sort((a, b) => b.createdAt - a.createdAt)
				.map(giftJson);
			return Response.json({ gifts });
		}
		case 'GET /admin/gift': {
			const gift = state.gifts.get(url.searchParams.get('code') ?? '');
			if (!gift) return Response.json({ error: 'not found' }, { status: 404 });
			const daily = new Map<number, number>();
			for (const claim of gift.claims) {
				const day = Math.floor(claim.at / 86_400_000) * 86_400_000;
				daily.set(day, (daily.get(day) ?? 0) + 1);
			}
			return Response.json({
				gift: giftJson(gift),
				claims: [...gift.claims]
					.reverse()
					.map((claim) => ({ uid: claim.uid, name: nameOf(claim.uid), claimedAt: claim.at })),
				daily: [...daily].map(([day, count]) => ({ day, count }))
			});
		}
		case 'POST /account/delete': {
			const ids = (body ?? {}) as { subject?: string; userId?: string; uid?: number };
			if (!ids.userId && !ids.subject) {
				return Response.json({ error: 'missing fields' }, { status: 400 });
			}
			state.deletedAccounts = [...(state.deletedAccounts ?? []), ids];
			return Response.json({ ok: true });
		}
		case 'POST /gift/redeem': {
			const input = (body ?? {}) as { code?: string; uid?: string };
			const gift = state.gifts.get(String(input.code ?? ''));
			const at = Date.now();
			if (!gift) return Response.json({ error: 'unknown' }, { status: 404 });
			if (gift.validFrom && at < gift.validFrom)
				return Response.json({ error: 'not-started' }, { status: 409 });
			if (gift.validUntil && at > gift.validUntil)
				return Response.json({ error: 'expired' }, { status: 409 });
			if (gift.claims.some((claim) => claim.uid === String(input.uid)))
				return Response.json({ error: 'claimed' }, { status: 409 });
			if (gift.maxUses > 0 && gift.claims.length >= gift.maxUses)
				return Response.json({ error: 'exhausted' }, { status: 409 });
			gift.claims.push({ uid: String(input.uid), at });
			return Response.json({ kind: gift.kind, days: gift.days });
		}
		case 'POST /reward/referral':
			return Response.json({ granted: true });
		case 'POST /ai-keys': {
			const input = (body ?? {}) as {
				subject?: string;
				provider?: string;
				key?: string;
				hint?: string;
				model?: string;
			};
			if (!input.subject || !input.provider || !input.key || !input.hint) {
				return Response.json({ error: 'invalid key' }, { status: 400 });
			}
			const id = `${input.subject}:${input.provider}`;
			const now = Math.floor(Date.now() / 1000);
			const previous = state.aiKeys.get(id);
			state.aiKeys.set(id, {
				provider: input.provider,
				key: input.key,
				hint: input.hint,
				model: input.model ?? '',
				createdAt: previous?.createdAt ?? now,
				updatedAt: now,
				lastUsedAt: previous?.lastUsedAt ?? null
			});
			return Response.json({ ok: true, updatedAt: now });
		}
		case 'DELETE /ai-keys': {
			const subject = url.searchParams.get('subject') ?? '';
			const provider = url.searchParams.get('provider') ?? '';
			state.aiKeys.delete(`${subject}:${provider}`);
			return Response.json({ ok: true });
		}
		case 'POST /ai-key/used': {
			const { subject, provider } = (body ?? {}) as { subject?: string; provider?: string };
			const row = state.aiKeys.get(`${subject}:${provider}`);
			if (row) row.lastUsedAt = Math.floor(Date.now() / 1000);
			return Response.json({ ok: true });
		}
	}
	if (request.method === 'DELETE' && url.pathname.startsWith('/fwd/links/')) {
		const id = Number(url.pathname.split('/').pop());
		state.links = state.links.filter((link) => link.id !== id);
		return Response.json({ ok: true });
	}
	return undefined;
}

/** The short links of whoever asks, and new ones. */
function fwdLinks(
	url: URL,
	request: Request,
	state: FakeState,
	body: unknown
): Response | undefined {
	if (url.pathname !== '/fwd/links') return undefined;
	if (request.method !== 'POST') {
		const author = url.searchParams.get('author') ?? '';
		return Response.json({ links: state.links.map((link) => ({ ...link, author })) });
	}
	const { author, target, title } = body as Record<string, string>;
	const id = Math.max(0, ...state.links.map((link) => link.id)) + 1;
	const link = { id, target, title, createdAt: Date.now() };
	state.links = [link, ...state.links];
	return Response.json({ ...link, author }, { status: 201 });
}

/** A colourful SVG thumbnail per key, so the mock's result grid looks like real media. */
function mockThumb(key: string): Response {
	const hue = [...key].reduce((n, c) => n + c.charCodeAt(0), 0) % 360;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640">
		<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="hsl(${hue} 70% 55%)"/>
			<stop offset="1" stop-color="hsl(${(hue + 60) % 360} 70% 35%)"/>
		</linearGradient></defs>
		<rect width="640" height="640" fill="url(#g)"/>
		<circle cx="320" cy="280" r="120" fill="rgb(255 255 255 / .25)"/>
		<text x="320" y="520" font-family="sans-serif" font-size="48" fill="white" text-anchor="middle">${key}</text>
	</svg>`;
	return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } });
}

/** The viz search index: collections, two mock hits and their thumbnails. */
function viz(url: URL, request: Request): Response | undefined {
	switch (url.pathname) {
		case '/api/collections':
			return Response.json([
				{ name: 'memes', count: 2 },
				{ name: 'media', count: 1 },
				{ name: 'newsmix', count: 1 }
			]);
		case '/api/search/text':
		case '/api/search/image':
			if (request.method !== 'POST') return undefined;
			return Response.json([
				{
					item_id: 1,
					thumb_url: '/viz/api/thumbs/mock-1',
					score: 0.93,
					origin: {
						channel_id: 42,
						channel_username: 'frontreport',
						message_id: 1188,
						posted_at: '2024-06-04T05:46:40Z'
					},
					backup: null
				},
				{
					item_id: 2,
					thumb_url: '/viz/api/thumbs/mock-2',
					score: 0.81,
					origin: null,
					backup: {
						channel_id: 43,
						channel_username: null,
						message_id: 2201,
						posted_at: '2024-06-03T18:02:00Z'
					}
				}
			]);
		case '/api/history/1':
		case '/api/history/2':
			return Response.json([]);
	}
	if (url.pathname.startsWith('/api/thumbs/') || url.pathname.startsWith('/thumbs/')) {
		return mockThumb(url.pathname.split('/').pop() || 'mock');
	}
	return undefined;
}

/** Read-only account data: usage, referrals, push, search collections and one invite. */
function account(url: URL, request: Request): Response | undefined {
	if (request.method !== 'GET') return undefined;
	switch (url.pathname) {
		case '/usage':
			return Response.json({ used: 0, exported: 0, usedAt: [] });
		case '/referrals':
			return Response.json({ invited: 0, converted: 0 });
		case '/newsmix/account':
			return Response.json({ account: null });
		case '/newsmix/collections':
			return Response.json({
				collections: [
					{ name: 'memes', points: 18_240 },
					{ name: 'media', points: 96_412 },
					{ name: 'newsmix', points: 0 }
				]
			});
		case '/fwd/stats': {
			const daysAgo = (days: number) =>
				new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
			return Response.json({
				links: 2,
				clicks: 34,
				perDay: [
					{ day: daysAgo(1), clicks: 12 },
					{ day: daysAgo(0), clicks: 22 }
				],
				top: [
					{ id: 1, title: 'Ukraine briefing', target: 'https://example.com/a', clicks: 21 },
					{ id: 2, title: 'Frontline map', target: 'https://example.com/b', clicks: 13 }
				],
				recent: [
					{
						linkId: 1,
						title: 'Ukraine briefing',
						address: '203.0.113.7',
						at: Date.now() - 3_600_000
					}
				]
			});
		}
		case '/push':
		case '/push/all':
			return Response.json({ subscriptions: [] });
		case '/editor-invite':
			return Response.json({
				telegramId: 1,
				createdBy: 2,
				createdAt: 1_790_000_000,
				expiresAt: 1_790_086_400,
				usedAt: null,
				revokedAt: null
			});
	}
	return undefined;
}

/** Stored AI keys: the list never carries ciphertext, one key does. */
function aiKeys(url: URL, state: FakeState): Response | undefined {
	if (url.pathname === '/ai-keys') {
		const subject = url.searchParams.get('subject') ?? '';
		const keys = [...state.aiKeys.entries()]
			.filter(([id]) => id.startsWith(`${subject}:`))
			.map(([, { provider, hint, model, createdAt, updatedAt, lastUsedAt }]) => ({
				provider,
				hint,
				model,
				createdAt,
				updatedAt,
				lastUsedAt
			}));
		return Response.json({ keys });
	}
	if (url.pathname === '/ai-key') {
		const subject = url.searchParams.get('subject') ?? '';
		const provider = url.searchParams.get('provider') ?? '';
		const row = state.aiKeys.get(`${subject}:${provider}`);
		if (!row) return new Response('not found', { status: 404 });
		return Response.json({ key: row.key, hint: row.hint, model: row.model });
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

/** Start the stub on `port`; `extra` handles anything a test needs beyond Newsmix,
 * account data and settings. Port 0 picks a free port. */
export function startFakeDataApi(port: number, extra?: Handler): FakeDataApi {
	let settings = settingsHandler();
	const state: FakeState = {
		favorites: new Map(),
		events: [],
		aiKeys: new Map(),
		gifts: startGifts(),
		profiles: new Map(),
		links: startLinks(),
		admin: startAdmin()
	};
	const requests: RecordedRequest[] = [];
	let overrides = new Map<string, { handler: Handler; times: number }>();

	const server = Bun.serve({
		port,
		hostname: '127.0.0.1',
		async fetch(request) {
			const url = new URL(request.url);
			const body = await jsonBody(request);
			if (url.pathname === '/_mock') {
				const { path, status, json, times = 1 } = (body ?? {}) as Record<string, never>;
				const handler = () => Response.json(json ?? { error: 'injected failure' }, { status });
				overrides.set(path, { handler, times });
				return Response.json({ ok: true });
			}
			requests.push({
				method: request.method,
				path: url.pathname,
				query: Object.fromEntries(url.searchParams),
				body
			});
			const queued = overrides.get(url.pathname);
			if (queued) {
				if (--queued.times <= 0) overrides.delete(url.pathname);
				const answer = await queued.handler(url, request);
				if (answer) return answer;
			}
			return (
				(await extra?.(url, request)) ??
				adminAnswer(url, request, body, state.admin, state) ??
				(await stateful(url, request, state, body)) ??
				aiKeys(url, state) ??
				fwdLinks(url, request, state, body) ??
				(await settings(url, request)) ??
				newsmix(url, state) ??
				viz(url, request) ??
				account(url, request) ??
				new Response('not found', { status: 404 })
			);
		}
	});

	return {
		port: server.port,
		url: `http://127.0.0.1:${server.port}`,
		state,
		requests,
		override(path, handler, times = 1) {
			overrides.set(path, { handler, times });
		},
		fail(path, status = 500, times = 1) {
			overrides.set(path, {
				handler: () => Response.json({ error: 'injected failure' }, { status }),
				times
			});
		},
		reset() {
			requests.length = 0;
			overrides = new Map();
			settings = settingsHandler();
			state.favorites.clear();
			state.events.length = 0;
			state.aiKeys.clear();
			state.gifts = startGifts();
			state.profiles.clear();
			state.links = startLinks();
			state.admin = startAdmin();
		},
		stop(force?: boolean) {
			void server.stop(force);
		}
	};
}

/** More countries for the Intel page: code, sources, posting sources, posts per week. */
const OTHER_REGIONS: [string, number, number, number[]][] = [
	['RU', 71, 60, [2900, 3100, 3000, 3600]],
	['US', 44, 38, [980, 1020, 1000, 1010]],
	['IL', 32, 30, [1200, 900, 1100, 2100]],
	['DE', 24, 20, [410, 400, 380, 390]],
	['GB', 21, 17, [300, 310, 290, 200]],
	['PL', 12, 10, [160, 150, 170, 260]],
	['FR', 11, 7, [140, 150, 130, 120]],
	['TR', 9, 8, [210, 190, 220, 230]],
	['SY', 8, 6, [180, 260, 240, 90]],
	['LB', 7, 6, [150, 170, 160, 350]],
	['IR', 6, 5, [140, 120, 150, 160]],
	['CN', 5, 3, [60, 50, 70, 55]],
	['TW', 4, 4, [40, 45, 50, 85]],
	['LT', 3, 3, [30, 32, 28, 35]],
	['EG', 3, 2, [22, 25, 20, 24]],
	['SD', 2, 1, [9, 4, 6, 3]],
	['MT', 1, 1, [2, 3, 1, 2]],
	['SG', 1, 1, [5, 4, 6, 5]]
];

function otherRegions() {
	const now = Math.floor(Date.now() / 1000);
	return OTHER_REGIONS.map(([region, sources, active, weeks], index) => ({
		region,
		sources,
		active,
		posts: weeks.reduce((sum, week) => sum + week, 0),
		weeks,
		headlines: [
			`Ministry of defence publishes its weekly figures (${region}).`,
			`Airspace closed for several hours after a drone was sighted near the airport (${region}).`,
			`Parliament debates the new budget (${region}).`
		].map((text, i) => ({
			text,
			at: now - 60 * (4 + index * 13 + i * 170),
			channel: ['Lagebericht', 'Map Watch', 'Front Report'][(index + i) % 3]
		}))
	}));
}

/** One event as several channels reported it, with the minutes each of them took. */
function story(title: string, minutesAgo: number, channels: [string, string, number][]) {
	const firstAt = Math.floor(Date.now() / 1000) - minutesAgo * 60;
	return {
		title,
		firstAt,
		lastAt: firstAt + Math.max(...channels.map(([, , minutes]) => minutes)) * 60,
		channels: channels.map(([name, bias, minutes], index) => ({
			channelId: 1000 + index,
			name,
			// Invented names, so no picture is asked for from Telegram.
			username: null,
			bias,
			messageId: 100 + index,
			postedAt: firstAt + minutes * 60
		}))
	};
}
