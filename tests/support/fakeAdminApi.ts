/** The admin console's part of the fake data API: users, roles, invites, gift codes, telemetry,
 * collectors and services.
 *
 * Everybody and everything in here is made up. The surnames mean "example" or "template" in some
 * language, the addresses use example.org, and all ids lie far above the ranges Telegram hands
 * out. The figures belong together: the user list, a user's page and the telemetry are all
 * counted from the same generated events, the way the real API counts them from one table.
 */

import type { FakeGift } from './fakeDataApi.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The real API reads at most this many events for one telemetry window. */
const EVENT_CAP = 5000;

export interface AdminEvent {
	at: number;
	uid: number;
	role: string;
	kind: string;
	target: string;
	detail: Record<string, unknown>;
}

interface Invite {
	code: string;
	telegramId: number;
	username: string | null;
	createdBy: number;
	/** Unix seconds, like the real API. */
	createdAt: number;
	expiresAt: number;
	usedAt: number | null;
	revokedAt: number | null;
}

interface Source {
	channelId: number;
	channelName: string;
	displayName: string | null;
	username: string | null;
	apiId: number | null;
	active: boolean;
	destination: number | null;
	subscribers: number | null;
	postsPerDay: number | null;
	crawledAt: number | null;
	missing: boolean;
}

/** What admin actions change, so that granting, revoking and moving can be tried out. */
export interface AdminState {
	roles: Map<string, { role: string; grantedAt: number }>;
	invites: Invite[];
	sources: Source[];
	/** Users whose app opens of the last 24 hours were reset, with the moment it happened. */
	resets: Map<number, number>;
}

/** The same number for the same seed, between 0 and 1. */
function dice(seed: number): number {
	let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
	x ^= x >>> 13;
	x = Math.imul(x, 0xc2b2ae35);
	return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}

interface Person {
	uid: number;
	name: string;
	/** Empty for somebody whose sign-in was never recorded. */
	subject: string;
	username: string | null;
	role: string;
	/** Days since the first visit. */
	since: number;
	/** How often this person shows up, compared with the others. */
	weight: number;
}

const TG = 990_000_000_100;
/** name, sign-in, username, role, first visit (days ago), activity */
const PEOPLE: [string, 'google' | 'tg' | 'legacy' | '', string | null, string, number, number][] = [
	['Ada Beispiel', 'google', null, 'admin', 90, 9],
	['Taras Zrazok', 'tg', 'taras_zrazok', 'admin', 90, 7],
	['Lena Muster', 'tg', 'lena_muster', 'editor', 88, 12],
	['Jonas Probe', 'google', null, 'editor', 80, 6],
	['Oksana Prykladna', 'tg', 'oksana_pryklad', 'editor', 61, 8],
	['Mira Entwurf', 'legacy', null, 'editor', 45, 2],
	['Paul Vorlage', 'tg', 'paul_vorlage', 'max', 70, 10],
	['Iryna Vzirets', 'google', null, 'max', 38, 5],
	['Emil Modell', 'tg', 'emil_modell', 'pro', 85, 7],
	['Nora Skizze', 'google', null, 'pro', 52, 4],
	['Sofiia Narys', 'tg', 'sofiia_narys', 'pro', 33, 6],
	['Ben Attrappe', 'google', null, 'pro', 21, 3],
	['Kira Blaupause', 'tg', null, 'pro', 12, 5],
	['Andrii Shablon', 'tg', 'andrii_shablon', 'pro', 6, 4],
	['Tom Platzhalter', 'google', null, 'free', 77, 1],
	['Hanna Attrappe', 'tg', 'hanna_attrappe', 'free', 49, 1],
	['Maximiliane-Alexandra von Musterhausen-Beispielsdorf', 'google', null, 'free', 40, 1],
	['Yevhen Maket', 'tg', 'yevhen_maket', 'free', 26, 2],
	['Olha Zrazkova', 'google', null, 'free', 17, 1],
	['Finn Testfall', 'tg', 'finn_testfall', 'editor', 9, 2],
	['Marta Eskiz', 'google', null, 'free', 5, 1],
	['Luca Prova', 'tg', 'luca_prova', 'free', 3, 1],
	['', 'tg', null, 'free', 2, 1],
	['', '', null, 'free', 1, 1]
];

/** An editor through an invite only: nothing is stored about the role. */
const INVITED = TG + 19;

/** Who brought ten people to a pass, with the days since the reward for it. */
const REWARDED = new Map([
	[TG + 6, 48],
	[TG + 11, 3]
]);

const people: Person[] = PEOPLE.map(([name, via, username, role, since, weight], index) => ({
	uid: TG + index,
	name,
	subject:
		via === 'google'
			? `email:${name.split(/[ -]/)[0].toLowerCase()}@example.org`
			: via === 'legacy'
				? 'google:990000000000000000001'
				: via === 'tg'
					? `tg:${TG + index}`
					: '',
	username,
	role,
	since,
	weight
}));

const loginOf = (person: Person): Record<string, unknown> =>
	person.subject
		? {
				subject: person.subject,
				name: person.name,
				provider: person.subject.startsWith('tg:') ? 'telegram' : 'google'
			}
		: {};

const APPS = ['/newsmix', '/newsmix', '/newsmix/stats', '/geo', '/viz', '/chart', '/socmed'];

/** One UTC day of events. Asking twice gives the same answer. */
function eventsOfDay(day: number, daysAgo: number): AdminEvent[] {
	const weekend = [0, 6].includes(new Date(day * DAY).getUTCDay());
	const count = Math.round((44 - daysAgo * 0.27) * (weekend ? 0.62 : 1) * (0.8 + dice(day) * 0.4));
	const present = people.filter((person) => person.since >= daysAgo);
	const weights = present.reduce((sum, person) => sum + person.weight, 0);
	return Array.from({ length: count }, (_, index): AdminEvent => {
		const roll = (part: number) => dice(day * 4096 + index * 8 + part);
		// Days are busier than nights.
		const at = day * DAY + Math.floor(((roll(0) + roll(1)) / 2) * DAY);
		const pick = roll(2);
		if (pick < 0.2) {
			const mcp = pick < 0.13;
			return {
				at,
				uid: 0,
				role: mcp ? 'max' : 'free',
				kind: mcp ? (pick < 0.02 ? 'mcp_export' : 'mcp_call') : 'error',
				target: mcp ? ['search_posts', 'channel_stats', 'top_words'][index % 3] : '/viz/api/search',
				detail: mcp ? {} : { status: 502 }
			};
		}
		let share = roll(3) * weights;
		const person = present.find((one) => (share -= one.weight) < 0) ?? present[0];
		const event = { at, uid: person.uid, role: person.role };
		const what = roll(4);
		if (what < 0.16 && person.subject) {
			const detail = loginOf(person);
			return { ...event, kind: 'login', target: String(detail.provider), detail };
		}
		if (what < 0.24 && ['max', 'editor', 'admin'].includes(person.role)) {
			const detail = { font: 'HP Simplified', watermark: roll(5) < 0.5, size: 1080 };
			return { ...event, kind: 'brand_render', target: 'news', detail };
		}
		if (what < 0.27) return { ...event, kind: 'push_subscribe', target: person.role, detail: {} };
		if (what < 0.285 && ['pro', 'max'].includes(person.role)) {
			const detail = { stars: person.role === 'max' ? 900 : 200, exp: at + 30 * DAY };
			return { ...event, kind: 'pass_purchase', target: person.role, detail };
		}
		const target = APPS[Math.floor(roll(6) * APPS.length)];
		return { ...event, kind: 'app_open', target, detail: {} };
	});
}

/** Everything that happened in the last 90 days, newest first, plus what the site recorded. */
function allEvents(
	now: number,
	{ events: recorded, gifts }: { events: Partial<AdminEvent>[]; gifts: Map<string, FakeGift> }
): AdminEvent[] {
	const today = Math.floor(now / DAY);
	const events = Array.from({ length: 91 }, (_, ago) => eventsOfDay(today - ago, ago)).flat();
	// Everybody signed in on their first day, so that each number has a name to it.
	for (const person of people) {
		const at = now - person.since * DAY - HOUR;
		if (!person.subject) events.push({ ...firstVisit(person, now), at });
		else
			events.push({
				at,
				uid: person.uid,
				role: person.role,
				kind: 'login',
				target: person.subject.startsWith('tg:') ? 'telegram' : 'google',
				detail: loginOf(person)
			});
	}
	// Codes were redeemed by more people than have a name here; those stay out of the list of users.
	const named = new Map(people.map((person) => [String(person.uid), person]));
	for (const { kind, days, claims } of gifts.values())
		for (const { uid, at } of claims) {
			const person = named.get(uid);
			if (!person || at < now - 90 * DAY) continue;
			const detail = { days: kind === 'reset' ? 0 : days };
			events.push({
				at,
				uid: person.uid,
				role: person.role,
				kind: 'gift_redeem',
				target: kind,
				detail
			});
		}
	for (const event of recorded) {
		events.push({
			at: event.at ?? now,
			uid: event.uid ?? 0,
			role: event.role ?? 'free',
			kind: event.kind ?? '',
			target: event.target ?? '',
			detail: event.detail ?? {}
		});
	}
	return events.filter((event) => event.at <= now).sort((a, b) => b.at - a.at);
}

const firstVisit = (person: Person, now: number): AdminEvent => ({
	at: now,
	uid: person.uid,
	role: person.role,
	kind: 'app_open',
	target: '/newsmix',
	detail: {}
});

/** The same summary the real API makes of its events. */
function telemetry(events: AdminEvent[], days: number, now: number) {
	const shown = events.filter((event) => event.at >= now - days * DAY).slice(0, EVENT_CAP);
	const count = (key: (event: AdminEvent) => string) => {
		const counts = new Map<string, number>();
		for (const event of shown) counts.set(key(event), (counts.get(key(event)) ?? 0) + 1);
		return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	};
	const today = Math.floor(now / DAY);
	const known = shown.filter((event) => event.uid);
	const roleOf = new Map<number, string>();
	for (const event of known) if (!roleOf.has(event.uid)) roleOf.set(event.uid, event.role);
	return {
		total: shown.length,
		uniqueUsers: roleOf.size,
		series: Array.from({ length: days }, (_, index) => {
			const day = today - (days - 1 - index);
			const own = shown.filter((event) => Math.floor(event.at / DAY) === day);
			return {
				date: new Date(day * DAY).toISOString().slice(0, 10),
				count: own.length,
				users: new Set(own.filter((event) => event.uid).map((event) => event.uid)).size
			};
		}),
		byKind: count((event) => event.kind),
		byRole: count((event) => event.role),
		byTarget: count((event) => event.target).slice(0, 10),
		byUid: count((event) => String(event.uid))
			.filter(([uid]) => uid !== '0')
			.slice(0, 10)
			.map(([uid, total]) => ({ uid: Number(uid), role: roleOf.get(Number(uid)), count: total })),
		recent: shown.slice(0, 50)
	};
}

function userRows(events: AdminEvent[], profiles: Profiles) {
	const own = new Map<number, AdminEvent[]>();
	for (const event of events) {
		if (!event.uid) continue;
		const list = own.get(event.uid);
		if (list) list.push(event);
		else own.set(event.uid, [event]);
	}
	return [...own].map(([uid, list]) => ({
		uid,
		firstAt: list.at(-1)!.at,
		lastAt: list[0].at,
		events: list.length,
		role: list[0].role,
		login: list.find((event) => event.kind === 'login')?.detail ?? {},
		...profileOf(uid, profiles)
	}));
}

type Profiles = Map<number, { firstName: string; username: string | null }>;

function profileOf(uid: number, profiles: Profiles) {
	const stored = profiles.get(uid);
	if (stored) return stored;
	const person = people.find((one) => one.uid === uid);
	// Only Telegram tells a first name and a username.
	return person?.subject.startsWith('tg:')
		? { firstName: person.name.split(' ')[0], username: person.username }
		: { firstName: '', username: null };
}

function userDetail(
	uid: number,
	events: AdminEvent[],
	gifts: Iterable<FakeGift>,
	profiles: Profiles,
	state: AdminState,
	now: number
) {
	const own = events.filter((event) => event.uid === uid);
	const opens = own.filter((event) => event.kind === 'app_open').map((event) => event.at);
	const since = Math.max(now - DAY, state.resets.get(uid) ?? 0);
	const usedAt = opens.filter((at) => at > since);
	const person = people.find((one) => one.uid === uid);
	const rewarded = REWARDED.get(uid);
	const invited = rewarded ? 12 : person ? Math.floor(dice(uid) * 5) : 0;
	return {
		uid,
		login: own.find((event) => event.kind === 'login')?.detail ?? {},
		events: own.length,
		firstAt: own.at(-1)?.at ?? null,
		lastAt: own[0]?.at ?? null,
		usage: {
			used24h: usedAt.length,
			usedTotal: opens.length,
			exported: Math.floor(opens.length / 9),
			usedAt,
			lastUsedAt: opens[0] ?? null
		},
		referrals: { invited, converted: rewarded ? 10 : Math.floor(invited / 2) },
		rewards: rewarded ? [{ kind: 'referral10', grantedAt: now - rewarded * DAY }] : [],
		gifts: [...gifts]
			.flatMap(({ code, kind, days, claims }) =>
				claims
					.filter((claim) => claim.uid === String(uid))
					.map((claim) => ({ code, kind, days, redeemedAt: claim.at }))
			)
			.sort((a, b) => b.redeemedAt - a.redeemedAt),
		...profileOf(uid, profiles),
		history: own.slice(0, 100)
	};
}

/** Gift codes in every state: running, nearly used up, planned, over. */
export function startGifts(now = Date.now()): Map<string, FakeGift> {
	const claims = (count: number, from: number, until: number, seed: number) =>
		Array.from({ length: count }, (_, index) => ({
			// The first ones belong to people the user list knows.
			uid: String(TG + ((index * 7 + seed) % 220)),
			at: Math.floor(now - from * DAY + dice(seed * 1000 + index) ** 1.6 * (from - until) * DAY)
		})).sort((a, b) => a.at - b.at);
	const gift = (
		code: string,
		kind: string,
		days: number,
		maxUses: number,
		[from, until]: [number | null, number | null],
		created: number,
		claimed: FakeGift['claims']
	): FakeGift => ({
		code,
		kind,
		days,
		maxUses,
		validFrom: from === null ? null : now + from * DAY,
		validUntil: until === null ? null : now + until * DAY,
		createdAt: now - created * DAY,
		claims: claimed
	});
	const list = [
		gift('NEWYEAR-DEMO', 'pro', 14, 200, [9, 23], 1, []),
		gift('demo-Kq7xT2', 'pro', 30, 1, [null, null], 2, []),
		gift('QUOTA-DEMO', 'reset', 1, 0, [-3, 4], 3, claims(12, 3, 0, 3)),
		gift('WINTER-DEMO', 'pro', 7, 50, [-12, 2], 13, claims(44, 12, 0, 5)),
		gift('demo-Zr4mB9', 'max', 30, 1, [null, null], 18, [
			{ uid: String(TG + 2), at: now - 17 * DAY }
		]),
		gift('PRESS-DEMO', 'max', 30, 5, [null, null], 40, claims(5, 39, 12, 6)),
		gift('demo-Hn5cW1', 'pro', 30, 1, [null, -20], 50, []),
		gift('SUMMER-DEMO', 'pro', 30, 100, [-110, -75], 120, claims(64, 110, 75, 8))
	];
	return new Map(list.map((one) => [one.code, one]));
}

const ACCOUNTS = [
	{ apiId: 99_000_001, name: 'Kestrel', sources: 905, perDay: 5200 },
	{ apiId: 99_000_002, name: 'Heron', sources: 322, perDay: 1900 },
	{ apiId: 99_000_003, name: 'Swift', sources: 371, perDay: 2400 },
	{ apiId: 99_000_004, name: 'Merlin', sources: 47, perDay: 310 },
	{ apiId: 99_000_005, name: 'Osprey', sources: 0, perDay: 0 }
];

const PLACES =
	'Harbour Valley Ridge Northern Coastal River Highland Border Island Forest Canal Summit Prairie Lakeside Eastern Delta Meadow Glacier Quarry Orchard Lighthouse Causeway Foothill Estuary Moorland Terrace Plateau Junction Viaduct Reservoir'.split(
		' '
	);
const PAPERS =
	'Dispatch Relay Log Watch Wire Bulletin Courier Notes Signal Desk Ledger Gazette Update Monitor Digest Report Herald Lookout Tribune Record'.split(
		' '
	);

/** Every channel the collectors follow. */
function startSources(now: number): Source[] {
	const owners = ACCOUNTS.flatMap(({ apiId, sources }) =>
		Array<number | null>(sources).fill(apiId)
	);
	owners.push(null, null, null, null, null);
	const names = owners.map((_, index) => {
		const round = Math.floor(index / (PLACES.length * PAPERS.length));
		const place = PLACES[index % PLACES.length];
		const paper = PAPERS[(Math.floor(index / PLACES.length) + index) % PAPERS.length];
		return `${place} ${paper}${round ? ` ${round + 1}` : ''}`;
	});
	// Three sources of the full account, which has no slot left to join them.
	const missing = [1230, 1288, 1395];
	return owners.map((apiId, index) => {
		const roll = (part: number) => dice(index * 8 + part);
		const reached = roll(1) > 0.04;
		return {
			channelId: -1_009_900_000_000 - index,
			channelName: names[index],
			displayName: roll(2) < 0.2 ? `${names[index]} (EN)` : null,
			username: roll(3) < 0.9 ? names[index].toLowerCase().replaceAll(' ', '_') : null,
			apiId,
			active: roll(4) > 0.09,
			destination: null,
			subscribers: reached ? Math.round(400 + roll(5) ** 6 * 480_000) : null,
			postsPerDay: reached ? Math.round(roll(6) ** 3 * 900) / 10 : null,
			crawledAt: Math.floor(now / 1000) - 7 * 3600,
			missing: missing.includes(index)
		};
	});
}

function collectors(state: AdminState, now: number) {
	const seconds = Math.floor(now / 1000);
	const today = Math.floor(now / DAY);
	const missing = state.sources.filter((source) => source.missing);
	const status = (part: Record<string, unknown>) => ({
		userId: 990_000_000_900,
		username: null,
		premium: false,
		channels: 0,
		supergroups: 0,
		groups: 0,
		slotLimit: 500,
		sourcesMissing: 0,
		missingSample: null,
		lastError: null,
		updatedAt: seconds - 4 * 60,
		...part
	});
	const reports: Record<number, Record<string, unknown> | null> = {
		99_000_001: status({
			username: 'kestrel_demo',
			premium: true,
			channels: 911,
			supergroups: 4,
			groups: 2,
			slotLimit: 1000
		}),
		99_000_002: status({
			username: 'heron_demo',
			premium: true,
			channels: 325,
			supergroups: 2,
			slotLimit: 1000,
			updatedAt: seconds - 9 * 60
		}),
		99_000_003: status({
			username: 'swift_demo',
			channels: 482,
			supergroups: 3,
			groups: 1,
			sourcesMissing: missing.length,
			missingSample:
				missing
					.map(({ username, channelName }) => (username ? `@${username}` : channelName))
					.join(', ') || null,
			lastError: 'flood wait 1240s while joining'
		}),
		99_000_004: status({
			username: 'merlin_demo',
			channels: 49,
			supergroups: 0,
			lastError: 'join @quarry_desk: username now points to another channel',
			updatedAt: seconds - 5 * 3600
		}),
		99_000_005: null
	};
	return {
		accounts: ACCOUNTS.map(({ apiId, name, perDay }) => {
			const own = state.sources.filter((source) => source.apiId === apiId);
			const report = reports[apiId];
			const daily = perDay
				? Array.from({ length: 30 }, (_, index) => {
						const day = today - (29 - index);
						const quiet = [0, 6].includes(new Date(day * DAY).getUTCDay()) ? 0.7 : 1;
						const left = index === 29 ? (now % DAY) / DAY : 1;
						const stopped = apiId === 99_000_004 && index === 29 ? 0 : 1;
						return {
							day: new Date(day * DAY).toISOString().slice(0, 10),
							posts: Math.round(perDay * quiet * left * stopped * (0.8 + dice(day + apiId) * 0.4))
						};
					})
				: [];
			return {
				apiId,
				name,
				assigned: own.length,
				active: own.filter((source) => source.active).length,
				status: report,
				slotsUsed: report ? Number(report.channels) + Number(report.supergroups) : null,
				healthy: report !== null && seconds - Number(report.updatedAt) <= 1800,
				daily,
				posts30d: daily.reduce((sum, { posts }) => sum + posts, 0)
			};
		}),
		unassigned: state.sources.filter((source) => source.apiId === null).length,
		runs: Array.from({ length: 14 }, (_, index) => {
			const startedAt = today * 86_400 - index * 86_400 + 3 * 3600 + Math.floor(dice(index) * 300);
			const failed = index === 4 ? 212 : Math.floor(dice(index + 50) * 9);
			return {
				kind: 'crawl',
				startedAt,
				finishedAt:
					startedAt + 3100 + Math.floor(dice(index + 90) * 900) + (index === 4 ? 4100 : 0),
				done: state.sources.length - failed,
				failed,
				added: Math.floor(dice(index + 20) * 6)
			};
		}).filter((run) => run.startedAt * 1000 <= now),
		tables: { status: true, daily: true, runs: true, profiles: true },
		now: seconds
	};
}

const PAGE_SIZE = 50;

function sourcePage(url: URL, state: AdminState) {
	const query = url.searchParams;
	const q = (query.get('q') ?? '').trim().toLowerCase();
	const account = query.get('api_id') ?? '';
	const active = query.get('active') ?? '';
	const page = Number(query.get('page') ?? 0) || 0;
	const found = state.sources
		.filter(
			(source) =>
				(!account ||
					(account === 'none' ? source.apiId === null : source.apiId === Number(account))) &&
				(!active || source.active === (active === '1')) &&
				(!q ||
					[source.channelName, source.displayName, source.username, String(source.channelId)].some(
						(text) => text?.toLowerCase().includes(q)
					))
		)
		.sort(
			(a, b) =>
				Number(b.active) - Number(a.active) ||
				(a.displayName ?? a.channelName).localeCompare(b.displayName ?? b.channelName)
		);
	return {
		sources: found.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
		total: found.length,
		page,
		pageSize: PAGE_SIZE
	};
}

/** The name behind a user number, as the latest sign-in tells it. */
export const nameOf = (uid: string): string | null =>
	people.find((person) => String(person.uid) === uid)?.name || null;

export function startAdmin(now = Date.now()): AdminState {
	const seconds = Math.floor(now / 1000);
	const day = 86_400;
	const invite = (
		number: number,
		username: string | null,
		created: number,
		part: Partial<Invite> = {}
	): Invite => ({
		code: `demo-invite-${number}`,
		telegramId: TG + 60 + number,
		username,
		createdBy: TG,
		createdAt: seconds - created * day,
		expiresAt: seconds + (7 - created) * day,
		usedAt: null,
		revokedAt: null,
		...part
	});
	return {
		roles: new Map(
			people
				.filter(({ role, uid }) => ['admin', 'editor'].includes(role) && uid !== INVITED)
				.map((person, index) => [
					person.subject,
					{ role: person.role, grantedAt: now - (person.since - index) * DAY }
				])
		),
		invites: [
			invite(1, 'Nadia Vorlage', 1),
			invite(2, 'Pavlo Eskiz', 6, { expiresAt: seconds + 9 * 3600 }),
			invite(3, 'Oksana Prykladna', 61, {
				telegramId: TG + 4,
				usedAt: seconds - 60 * day,
				expiresAt: seconds - 54 * day
			}),
			invite(6, 'Finn Testfall', 9, {
				telegramId: INVITED,
				usedAt: seconds - 8 * day,
				expiresAt: seconds + 5 * day
			}),
			invite(4, null, 30, { expiresAt: seconds - 23 * day }),
			invite(5, 'Greta Skizze', 34, {
				revokedAt: seconds - 33 * day,
				expiresAt: seconds - 27 * day
			})
		],
		sources: startSources(now),
		resets: new Map()
	};
}

/** Answers of the admin endpoints, or undefined for everything else. */
export function adminAnswer(
	url: URL,
	request: Request,
	body: unknown,
	state: AdminState,
	site: { events: Partial<AdminEvent>[]; gifts: Map<string, FakeGift>; profiles: Profiles },
	now = Date.now()
): Response | undefined {
	const query = url.searchParams;
	const input = (body ?? {}) as Record<string, unknown>;
	switch (`${request.method} ${url.pathname}`) {
		case 'GET /telemetry': {
			const days = Math.min(90, Math.max(1, Number(query.get('days')) || 14));
			return Response.json(telemetry(allEvents(now, site), days, now));
		}
		case 'GET /admin/users': {
			const q = (query.get('q') ?? '').trim().toLowerCase();
			const limit = Math.min(500, Math.max(1, Number(query.get('limit')) || 100));
			const users = userRows(allEvents(now, site), site.profiles)
				.filter(({ uid, login, firstName, username }) =>
					[String(uid), login.subject, login.name, firstName, username].some((text) =>
						String(text ?? '')
							.toLowerCase()
							.includes(q)
					)
				)
				.sort((a, b) => b.lastAt - a.lastAt)
				.slice(0, limit);
			return Response.json({ users });
		}
		case 'GET /admin/user': {
			const uid = Number(query.get('uid'));
			if (!(uid > 0)) return Response.json({ error: 'invalid uid' }, { status: 400 });
			const events = allEvents(now, site);
			return Response.json(userDetail(uid, events, site.gifts.values(), site.profiles, state, now));
		}
		case 'GET /pass': {
			// Only a payment through Telegram leaves a pass on the account.
			const person = people.find(({ uid }) => uid === Number(query.get('uid')));
			const paid = person?.subject.startsWith('tg:') && ['pro', 'max'].includes(person.role);
			const exp = now + (4 + (Number(person?.uid) % 23)) * DAY;
			return Response.json({
				pass: paid ? { plan: person?.role, exp, source: 'stars', updatedAt: exp - 30 * DAY } : null
			});
		}
		case 'POST /usage/reset':
			state.resets.set(Number(input.uid), now);
			return Response.json({ ok: true });
		case 'GET /roles':
			return Response.json({
				roles: [...state.roles].map(([subject, grant]) => ({ subject, ...grant }))
			});
		case 'POST /role': {
			const subject = String(input.subject ?? '').toLowerCase();
			if (input.role) state.roles.set(subject, { role: String(input.role), grantedAt: now });
			else state.roles.delete(subject);
			return Response.json({ ok: true });
		}
		case 'GET /editor-invites':
			return Response.json({ invites: state.invites });
		case 'POST /editor-invite': {
			const seconds = Math.floor(now / 1000);
			state.invites.unshift({
				code: String(input.code),
				telegramId: Number(input.telegramId),
				username: (input.username as string | null) ?? null,
				createdBy: Number(input.createdBy),
				createdAt: seconds,
				expiresAt: seconds + Number(input.days ?? 7) * 86_400,
				usedAt: null,
				revokedAt: null
			});
			return Response.json({ ok: true });
		}
		case 'POST /editor-invite/revoke': {
			const invite = state.invites.find(({ code }) => code === input.code);
			if (invite) invite.revokedAt = Math.floor(now / 1000);
			return Response.json({ ok: true });
		}
		case 'GET /admin/collectors':
			return Response.json(collectors(state, now));
		case 'GET /admin/collectors/sources':
			return Response.json(sourcePage(url, state));
		case 'POST /admin/collectors/assign': {
			const apiId = Number(input.api_id);
			if (!ACCOUNTS.some((account) => account.apiId === apiId))
				return Response.json({ error: 'unknown account' }, { status: 400 });
			const ids = new Set(input.channel_ids as number[]);
			const moved = state.sources.filter((source) => ids.has(source.channelId));
			for (const source of moved) source.apiId = apiId;
			return Response.json({ moved: moved.length, apiId });
		}
		case 'GET /gateway/status': {
			const ms = (base: number) =>
				Math.round(base * (0.8 + dice(Math.floor(now / 5000) + base) * 0.6));
			return Response.json({
				services: [
					{ name: 'data', ok: true, status: 200, ms: ms(9) },
					{ name: 'viz', ok: true, status: 200, ms: ms(48) },
					{ name: 'tartar', ok: true, status: 200, ms: ms(6) },
					{ name: 'mcp', ok: true, status: 200, ms: ms(14) }
				]
			});
		}
		case 'GET /health':
			return Response.json(health(now));
	}
	return undefined;
}

const MB = 1_048_576;
/** Sizes of the largest tables in MB; the rest of the database is not named. */
const TABLES: [string, number][] = [
	['newsmix_posts', 3911],
	['newsmix_post_words', 1220],
	['newsmix_readings', 684],
	['newsmix_citations', 212],
	['mn_channel_stats', 96],
	['mn_events', 61],
	['mn_source_profiles', 24],
	['sources', 12],
	['mn_collector_daily', 5],
	['mn_usage', 3],
	['mn_gift_claims', 1],
	['mn_gift_codes', 0.2]
];

const health = (now: number) => ({
	dbBytes: 6402 * MB,
	dbPretty: '6402 MB',
	postgresVersion:
		'PostgreSQL 18.1 (Debian 18.1-1) on x86_64-pc-linux-gnu, compiled by gcc, 64-bit',
	tables: TABLES.map(([name, size]) => [name, Math.round(size * MB)]),
	connections: 14,
	at: Math.floor(now / 1000),
	host: {
		cpuPercent: Math.round(18 + dice(Math.floor(now / 5000)) * 20),
		memory: { totalBytes: 24_576 * MB, availableBytes: 9_830 * MB, percent: 60 },
		disk: { totalBytes: 409_600 * MB, freeBytes: 86_016 * MB, percent: 79 },
		uptimeSeconds: 23 * 86_400 + 5 * 3600
	}
});
