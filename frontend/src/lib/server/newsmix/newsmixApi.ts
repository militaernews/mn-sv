/** Newsmix data operations. Every call goes over HTTP to the data API; the
 * site never talks to the database directly, so this layer can be tested
 * against a fake backend and the backend on its own. */
import { backendJson } from '#lib/server/core/backend.js';
import { canonicalBias, regionCodes } from '#lib/newsmix/regions.js';
import type { EngagementDay, EngagementFigures } from '#lib/newsmix/engagement.js';
import type { HistoryMonth } from '#lib/newsmix/types.js';
import type { HistoryRange } from '#lib/newsmix/history.js';
import type { Stories } from '#lib/newsmix/stories.js';

type Row = Record<string, unknown>;

export interface SourceRow {
	channelId: number;
	channelName: string;
	displayName: string | null;
	username: string | null;
	bias: string | null;
	/** Content language(s), e.g. "German" or "German/English". */
	language: string | null;
	invite: string | null;
	avatarFileId: string | null;
	/** Some endpoints expose the avatar file id under its column name. */
	avatar?: string | null;
	apiId?: number | null;
	destination?: number | null;
	detailId?: number | null;
	description: string | null;
	rating: number | null;
	/** Editorial reliability assessment, 1 (unreliable) to 5 (very reliable). Public. */
	reliability?: number | null;
	reliabilityNote?: string | null;
	reliabilityAt?: string | null;
	isActive: boolean | null;
	isSpread: boolean | null;
	/** Latest subscriber count from the profile crawl (only some endpoints return it). */
	subscribers?: number | null;
	/** False for channels known only from links, outside the catalogue (network only). */
	tracked?: boolean | null;
	destinationName?: string | null;
	accountName?: string | null;
	/** Editors' primary category and official mark; null leaves it to the suggestion. */
	category?: string | null;
	official?: boolean | null;
	/** Automated profile (mn_channel_analysis); see `#lib/newsmix/analysis.js`. */
	suggestedCategory?: string | null;
	suggestedOfficial?: boolean | null;
	topics?: unknown;
	postLanguages?: unknown;
	factuality?: number | null;
	factualityNote?: string | null;
	analysisModel?: string | null;
	analysedAt?: string | null;
	/** The non-Latin name the automated Latin display name replaced. */
	originalName?: string | null;
}
export interface FileRow {
	id: string;
	key: string;
	fileName: string;
	contentType: string;
	sizeBytes: number;
	uploadedBy: string;
	uploadedAt?: string | Date;
}
export interface UserRow {
	id: string;
	email: string | null;
	telegramId: number | null;
	username: string | null;
	picture: string | null;
	isAdmin: boolean;
	createdAt: string | Date;
}
export interface SessionRow {
	id: string;
	userId: string;
	expiresAt: string | Date;
}
export interface PendingEditRow {
	id: number;
	channelId: number | null;
	userId: string;
	channelName: string | null;
	username: string | null;
	bias: string | null;
	invite: string | null;
	avatar: string | null;
	bloats: string | null;
	status: string;
	createdAt: string | Date;
	reviewedAt: string | Date | null;
	reviewedBy: string | null;
}
export interface PendingCreationRow {
	id: number;
	userId: string;
	channelId: number | null;
	channelName: string;
	username: string;
	bias: string;
	invite: string | null;
	avatar: string | null;
	bloats: string | null;
	status: string;
	createdAt: string | Date;
	reviewedAt: string | Date | null;
	reviewedBy: string | null;
}
export interface AvatarFile {
	id: string;
	key: string;
}
export interface PendingEditView {
	edit: PendingEditRow;
	source: { channelId: number; channelName: string | null; avatar: string | null };
	user: { id: string; username: string | null };
	editAvatarFile: AvatarFile | null;
}
export interface PendingCreationView {
	creation: PendingCreationRow;
	user: { id: string; username: string | null };
	avatarFile: AvatarFile | null;
}
/** Measured per-source signals over the last `windowDays` of collected posts. */
export interface SourceSignals {
	channelId: number;
	/** Posts with text in the window. */
	posts: number;
	/** Posts with a similar post from another tracked source within 12 hours. */
	corroborated: number;
	/** Posts that link to a channel or an article. */
	sourced: number;
	windowDays: number;
	/** Unix seconds. */
	computedAt: number;
	/** From the crawler's channel profile; null until the channel was crawled. */
	subscribers: number | null;
	postsPerDay: number | null;
	/** Share of the channel's latest posts that are forwards, 0–1. */
	forwardShare: number | null;
	/** Unix seconds of the channel's latest post. */
	lastPostAt: number | null;
}

export interface NetworkGraph {
	channels: SourceRow[];
	/** weight = forwards + mentions between two tracked channels. */
	edges: {
		citing_id: number;
		cited_id: number;
		weight: number;
		forwards?: number;
		mentions?: number;
	}[];
	stats: { channel_id: number; posts: number }[];
	/** Forwards of published posts from a source into a Newsmix channel. */
	routes?: { fromId: number; toId: number; forwards: number }[];
	signals?: SourceSignals[];
}

export interface OverviewRanked {
	channelId: number;
	name: string;
	username: string | null;
	bias: string | null;
	posts: number;
}

/** How big Newsmix is: sources, posts, feeds and their audiences. */
export interface NewsmixOverview {
	sources: { total: number; active: number; regions: number; rated: number; official: number };
	/** Active sources per country; a source filed under several countries counts for each. */
	regions: {
		region: string;
		sources: number;
		posts: number;
		active: number;
		weeks: number[];
		/** The newest reports from the country's tracked sources. */
		headlines: { text: string; at: number; channel: string }[];
	}[];
	/** Active sources per category (the editors' or else the suggested one; '' for none). */
	categories: { category: string; sources: number }[];
	languages: { language: string; sources: number }[];
	/** Posts collected, and how many of them went out to a feed. */
	posts: { total: number; forwarded: number };
	/** Audience of the active sources the crawler has profiled. */
	reach: { profiled: number; subscribers: number; forwardShare: number | null };
	/** Posts the sources published per day (unix seconds of midnight UTC), last 30 days. */
	daily: { day: number; posts: number; forwards: number }[];
	/** Posts per hour (unix seconds of the hour) over the last 24 complete hours; only for the one-day window. */
	hourly: { hour: number; posts: number; forwards: number }[];
	feeds: { channelId: number; name: string; posts: number; sources: number }[];
	topRecent: OverviewRanked[];
	topAll: OverviewRanked[];
	/** Channels the sources forward or mention most that Newsmix does not track yet. */
	untracked: {
		channelId: number;
		username: string | null;
		title: string;
		forwards: number;
		mentions: number;
		sources: number;
	}[];
	citations: { links: number; mentions: number; cited: number };
	/** Daily subscriber counts per tracked channel username: [unix seconds, subscribers]. */
	subscribers: Record<string, [number, number][]>;
}

const KEYS: Record<string, string> = {
	channelid: 'channelId',
	channelname: 'channelName',
	displayname: 'displayName',
	avatarfileid: 'avatarFileId',
	isactive: 'isActive',
	isspread: 'isSpread',
	destinationname: 'destinationName',
	accountname: 'accountName',
	accountid: 'accountId',
	apiid: 'apiId',
	groupid: 'groupId',
	sourcechannelname: 'sourceChannelName',
	sourceavatar: 'sourceAvatar',
	userusername: 'userUsername',
	avatarfilekey: 'avatarFileKey',
	createdat: 'createdAt',
	reviewedat: 'reviewedAt',
	reviewedby: 'reviewedBy',
	telegramid: 'telegramId',
	isadmin: 'isAdmin',
	userid: 'userId',
	expiresat: 'expiresAt',
	filename: 'fileName',
	contenttype: 'contentType',
	sizebytes: 'sizeBytes',
	uploadedby: 'uploadedBy',
	uploadedat: 'uploadedAt'
};

/** The backend returns lowercased column names; map them to camelCase. */
function camel<T>(row: Row): T {
	const out: Row = {};
	for (const [key, value] of Object.entries(row)) {
		const mapped =
			KEYS[key] ?? key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
		out[mapped] = value;
	}
	return out as T;
}

async function call<T>(method: string, path: string, query: Row = {}, body?: unknown): Promise<T> {
	return backendJson<T>(
		path,
		{ method, query, body: body === undefined ? undefined : JSON.stringify(body) },
		'Newsmix data API'
	);
}

/** Store a channel's countries as canonical ISO codes; legacy free text stays as it is. */
function canonicalCountries(values: Record<string, unknown>): Record<string, unknown> {
	if (typeof values.bias !== 'string') return values;
	return { ...values, bias: canonicalBias(values.bias) };
}

function avatarFile(row: Row): AvatarFile | null {
	const id = row.avatarFileId ?? row.avatarfileid;
	const key = row.avatarFileKey ?? row.avatarfilekey;
	return key ? { id: String(id ?? ''), key: String(key) } : null;
}

export async function listSources(
	options: { name?: string; bias?: string; active?: boolean; id?: number } = {}
): Promise<SourceRow[]> {
	const result = await call<{ sources: Row[] }>('GET', '/newsmix/sources', options);
	return result.sources.map((row) => camel<SourceRow>(row));
}

export async function getSource(id: number): Promise<SourceRow | null> {
	return (await listSources({ id }))[0] ?? null;
}

export async function listSourcesByIds(ids: number[]): Promise<SourceRow[]> {
	if (!ids.length) return [];
	const wanted = new Set(ids);
	return (await listSources()).filter((row) => wanted.has(Number(row.channelId)));
}

export async function getChannelDetail(id: number): Promise<SourceRow | null> {
	return (await listSources({ id }))[0] ?? null;
}

export async function insertSource(values: Record<string, unknown>): Promise<void> {
	return call<void>('POST', '/newsmix/source', {}, canonicalCountries(values));
}

export async function updateSource(id: number, values: Record<string, unknown>): Promise<void> {
	return call<void>('PATCH', '/newsmix/source', {}, { id, ...canonicalCountries(values) });
}

export async function listDestinations(): Promise<
	{ channelId: number; name: string; groupId: number | null; footer: string | null }[]
> {
	const result = await call<{ destinations: Row[] }>('GET', '/newsmix/destinations');
	return result.destinations.map((row) =>
		camel<{ channelId: number; name: string; groupId: number | null; footer: string | null }>(row)
	);
}

export async function getBloats(channelId: number): Promise<string[]> {
	return (await call<{ patterns: string[] }>('GET', '/newsmix/bloats', { channelId })).patterns;
}

export async function replaceBloats(channelId: number, patterns: string[]): Promise<void> {
	return call<void>('POST', '/newsmix/bloats', {}, { channelId, patterns });
}

export async function listFiles(query: {
	id?: string;
	key?: string;
	ids?: string[];
}): Promise<FileRow[]> {
	const result = await call<{ files: Row[] }>('GET', '/newsmix/files', query);
	return result.files.map((row) => camel<FileRow>(row));
}

export async function insertFile(values: FileRow): Promise<{ id: string }> {
	await call<void>('POST', '/newsmix/file', {}, values);
	return { id: values.id };
}

export async function deleteFile(id: string): Promise<void> {
	return call<void>('DELETE', '/newsmix/file', { id });
}

export async function getUser(query: {
	id?: string;
	telegramId?: number;
	email?: string;
}): Promise<UserRow | null> {
	const result = await call<{ user: Row | null }>('GET', '/newsmix/user', query);
	return result.user ? camel<UserRow>(result.user) : null;
}

export async function insertUser(values: Record<string, unknown>): Promise<void> {
	return call<void>('POST', '/newsmix/user', {}, values);
}

export async function updateUser(id: string, values: Record<string, unknown>): Promise<void> {
	return call<void>('PATCH', '/newsmix/user', {}, { id, ...values });
}

export async function getSession(
	id: string
): Promise<{ session: SessionRow; user: UserRow } | null> {
	const result = await call<{ session: Row | null; user: Row | null }>('GET', '/newsmix/session', {
		id
	});
	if (!result.session || !result.user) return null;
	return { session: camel<SessionRow>(result.session), user: camel<UserRow>(result.user) };
}

export async function insertSession(values: SessionRow): Promise<void> {
	return call<void>('POST', '/newsmix/session', {}, values);
}

export async function deleteSession(id: string): Promise<void> {
	return call<void>('DELETE', '/newsmix/session', { id });
}

function nestPendingEdit(row: Row): PendingEditView {
	const edit = camel<PendingEditRow>(row);
	return {
		edit,
		source: {
			channelId: Number(row.channelid ?? edit.channelId),
			channelName: String(row.sourcechannelname ?? ''),
			avatar: (row.sourceavatar as string | null) ?? null
		},
		user: { id: edit.userId, username: (row.userusername as string | null) ?? null },
		editAvatarFile: avatarFile(row)
	};
}

function nestPendingCreation(row: Row): PendingCreationView {
	const creation = camel<PendingCreationRow>(row);
	return {
		creation,
		user: { id: creation.userId, username: (row.userusername as string | null) ?? null },
		avatarFile: avatarFile(row)
	};
}

export async function listPending(
	userId?: string,
	status = 'pending'
): Promise<{ edits: PendingEditView[]; creations: PendingCreationView[] }> {
	const result = await call<{ edits: Row[]; creations: Row[] }>('GET', '/newsmix/pending', {
		userId,
		status
	});
	return {
		edits: result.edits.map(nestPendingEdit),
		creations: result.creations.map(nestPendingCreation)
	};
}

export async function listSubmissions(userId: string): Promise<{
	creations: (PendingCreationRow & { avatarFile: AvatarFile | null })[];
	edits: (PendingEditRow & { avatarFile: AvatarFile | null })[];
}> {
	const result = await call<{ creations: Row[]; edits: Row[] }>('GET', '/newsmix/submissions', {
		userId
	});
	return {
		creations: result.creations.map((row) => ({
			...camel<PendingCreationRow>(row),
			avatarFile: avatarFile(row)
		})),
		edits: result.edits.map((row) => ({
			...camel<PendingEditRow>(row),
			avatarFile: avatarFile(row)
		}))
	};
}

async function pendingRows(
	kind: 'edits' | 'creations',
	id: number,
	userId?: string
): Promise<Row | null> {
	const result = await call<{ edits: Row[]; creations: Row[] }>('GET', '/newsmix/pending', {
		userId,
		status: 'all'
	});
	return result[kind].find((row) => Number(row.id) === id) ?? null;
}

export async function getPendingEdit(id: number, userId?: string): Promise<PendingEditRow | null> {
	const row = await pendingRows('edits', id, userId);
	return row ? camel<PendingEditRow>(row) : null;
}

export async function getPendingEditForUser(
	channelId: number,
	userId: string
): Promise<PendingEditRow | null> {
	const result = await call<{ edits: Row[] }>('GET', '/newsmix/pending', {
		userId,
		status: 'pending'
	});
	const row = result.edits.find(
		(candidate) => Number(candidate.channelid ?? candidate.channelId) === channelId
	);
	return row ? camel<PendingEditRow>(row) : null;
}

export async function getPendingCreation(
	id: number,
	userId?: string
): Promise<PendingCreationRow | null> {
	const row = await pendingRows('creations', id, userId);
	return row ? camel<PendingCreationRow>(row) : null;
}

export async function insertPendingEdit(values: Record<string, unknown>): Promise<void> {
	return call<void>('POST', '/newsmix/pending-edit', {}, canonicalCountries(values));
}

export async function updatePendingEdit(
	id: number,
	values: Record<string, unknown>
): Promise<void> {
	return call<void>('PATCH', '/newsmix/pending-edit', {}, { id, ...canonicalCountries(values) });
}

export async function deletePendingEdit(id: number): Promise<void> {
	return call<void>('DELETE', '/newsmix/pending-edit', { id });
}

export async function insertPendingCreation(values: Record<string, unknown>): Promise<void> {
	return call<void>('POST', '/newsmix/pending-creation', {}, canonicalCountries(values));
}

export async function updatePendingCreation(
	id: number,
	values: Record<string, unknown>
): Promise<void> {
	return call<void>(
		'PATCH',
		'/newsmix/pending-creation',
		{},
		{ id, ...canonicalCountries(values) }
	);
}

export async function deletePendingCreation(id: number): Promise<void> {
	return call<void>('DELETE', '/newsmix/pending-creation', { id });
}

const nullable = (value: unknown) =>
	value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);

export async function network(): Promise<NetworkGraph> {
	const result = await call<{
		channels: Row[];
		edges: Row[];
		routes?: Row[];
		stats: Row[];
		signals?: Row[];
	}>('GET', '/newsmix/network');
	return {
		channels: result.channels.map((row) => camel<SourceRow>(row)),
		edges: result.edges.map((edge) => ({
			citing_id: Number(edge.citingid ?? edge.citing_id),
			cited_id: Number(edge.citedid ?? edge.cited_id),
			weight: Number(edge.weight),
			forwards: Number(edge.forwards ?? 0),
			mentions: Number(edge.mentions ?? edge.weight ?? 0)
		})),
		routes: (result.routes ?? []).map((route) => ({
			fromId: Number(route.fromId ?? route.fromid),
			toId: Number(route.toId ?? route.toid),
			forwards: Number(route.forwards)
		})),
		stats: result.stats.map((row) => ({
			channel_id: Number(row.channelid ?? row.channel_id),
			posts: Number(row.posts)
		})),
		signals: (result.signals ?? []).map((row) => ({
			channelId: Number(row.channelId ?? row.channelid),
			posts: Number(row.posts ?? 0),
			corroborated: Number(row.corroborated ?? 0),
			sourced: Number(row.sourced ?? 0),
			windowDays: Number(row.windowDays ?? row.windowdays ?? 0),
			computedAt: Number(row.computedAt ?? row.computedat ?? 0),
			subscribers: nullable(row.subscribers),
			postsPerDay: nullable(row.postsPerDay ?? row.postsperday),
			forwardShare: nullable(row.forwardShare ?? row.forwardshare),
			lastPostAt: nullable(row.lastPostAt ?? row.lastpostat)
		}))
	};
}

/** One edit or deletion of a collected post. */
export interface PostEvent {
	channelId: number;
	messageId: number;
	/** `edit` or `delete`. */
	kind: string;
	/** The content the post had before the event. */
	text: string | null;
	/** Unix seconds of the event. */
	at: number;
}

/** The edit and deletion history of a channel's posts, newest first. */
export async function postEvents(channelId: number): Promise<PostEvent[]> {
	const r = await call<{ events?: Row[] }>('GET', '/newsmix/post-events', { channelId });
	return (r.events ?? []).map((row) => ({
		channelId: int(row.channelId ?? row.channelid),
		messageId: int(row.messageId ?? row.messageid),
		kind: String(row.kind ?? ''),
		text: typeof row.text === 'string' && row.text ? row.text : null,
		at: int(row.at)
	}));
}

/** The size of the collected corpus, as the research page shows it. */
export interface Corpus {
	channels: number;
	active: number;
	texts: number;
	languages: number;
	readings: number;
	citations: number;
	/** Unix seconds of the oldest and newest collected text. */
	firstPost: number;
	lastPost: number;
}

/** Counting takes the data API far longer than other answers when it has none stored yet, so
 *  the caller can bring its own time limit. */
export async function corpus(signal?: AbortSignal): Promise<Corpus> {
	const r = await backendJson<{ corpus?: Row }>('/newsmix/corpus', { signal }, 'Newsmix data API');
	const row = r.corpus ?? {};
	return {
		channels: int(row.channels),
		active: int(row.active),
		texts: int(row.texts),
		languages: int(row.languages),
		readings: int(row.readings),
		citations: int(row.citations),
		firstPost: int(row.first_post ?? row.firstPost),
		lastPost: int(row.last_post ?? row.lastPost)
	};
}

/** One tracked source, as the country overview lists it. */
export interface RegionSource {
	channelId: number;
	name: string;
	username: string | null;
	/** A government, military or other official account. */
	official: boolean;
	category: string | null;
	language: string | null;
}

/** The active sources filed under a country (ISO code), official accounts marked,
 * from the cached full source list instead of another upstream call. Pure. */
export function regionSourcesOf(rows: SourceRow[], region: string): RegionSource[] {
	return rows
		.filter((row) => row.isActive && regionCodes(row.bias).includes(region))
		.map((row) => ({
			channelId: row.channelId,
			name: String(row.displayName || row.channelName || row.channelId || ''),
			username: row.username || null,
			official: Boolean(row.official ?? row.suggestedOfficial),
			category: row.category || null,
			language: row.language || null
		}));
}

/** One recent post that talks about a country, whatever channel wrote it. */
export interface CountryPost {
	channelId: number;
	messageId: number;
	postedAt: number;
	text: string;
	name: string;
	username: string | null;
}

/** The latest posts carrying a country's flag, newest first. */
export async function countryPosts(region: string, limit = 12): Promise<CountryPost[]> {
	const r = await call<{ posts?: Row[] }>('GET', '/newsmix/country-posts', { region, limit });
	return (r.posts ?? []).map((row) => ({
		channelId: Number(row.channelId ?? row.channelid),
		messageId: Number(row.messageId ?? row.messageid),
		postedAt: Number(row.postedAt ?? row.postedat),
		text: String(row.text ?? ''),
		name: String(row.name ?? ''),
		username: typeof row.username === 'string' && row.username ? row.username : null
	}));
}

/** One word of a talking-points window and how often it appeared. */
export interface TalkingPoint {
	word: string;
	count: number;
}

/** What one country's channels said today and this week, from their texts. */
export interface TalkingPoints {
	region: string;
	today: { posts: number; words: TalkingPoint[] };
	week: { posts: number; words: TalkingPoint[] };
}

/** The most frequent words of a country's post texts of the last day and week. */
export async function talkingPoints(region: string): Promise<TalkingPoints> {
	const r = await call<Record<string, unknown>>('GET', '/newsmix/talking-points', { region });
	const window = (value: unknown): { posts: number; words: TalkingPoint[] } => {
		const row = (value ?? {}) as Row;
		return {
			posts: int(row.posts),
			words: Array.isArray(row.words)
				? (row.words as Row[]).map((word) => ({
						word: String(word.word ?? ''),
						count: int(word.count)
					}))
				: []
		};
	};
	return { region: String(r.region ?? region), today: window(r.today), week: window(r.week) };
}

const int = (value: unknown) => (value == null ? 0 : Number(value) || 0);
const ranked = (rows: Row[] = []): OverviewRanked[] =>
	rows.map((row) => ({
		channelId: int(row.channelId ?? row.channelid),
		name: String(row.name ?? row.channelId ?? ''),
		username: typeof row.username === 'string' && row.username ? row.username : null,
		bias: typeof row.bias === 'string' && row.bias ? row.bias : null,
		posts: int(row.posts)
	}));

/** The same event as several channels reported it, newest first. */
export async function latestStories(hours = 24, limit = 12): Promise<Stories> {
	return call<Stories>('GET', '/newsmix/stories', { hours: String(hours), limit: String(limit) });
}

/** The aggregated Newsmix figures for the stats page. */
/** Cache key of the overview aggregate, so every page shares one answer. */
export const overviewKey = (days = 30) => `newsmix:overview:${days}`;

export async function overview(days = 30): Promise<NewsmixOverview> {
	const r = await call<Record<string, Row & Row[]>>('GET', '/newsmix/overview', {
		days: String(days)
	});
	const sources = (r.sources ?? {}) as Row;
	const posts = (r.posts ?? {}) as Row;
	const reach = (r.reach ?? {}) as Row;
	const citations = (r.citations ?? {}) as Row;
	return {
		sources: {
			total: int(sources.total),
			active: int(sources.active),
			regions: int(sources.regions),
			rated: int(sources.rated),
			official: int(sources.official)
		},
		regions: ((r.regions ?? []) as Row[]).map((row) => ({
			region: String(row.region ?? ''),
			sources: int(row.sources),
			posts: int(row.posts),
			active: int(row.active),
			weeks: Array.isArray(row.weeks) ? (row.weeks as unknown[]).map((week) => int(week)) : [],
			headlines: Array.isArray(row.headlines)
				? (row.headlines as Row[]).map((line) => ({
						text: String(line.text ?? ''),
						at: int(line.at),
						channel: String(line.channel ?? '')
					}))
				: []
		})),
		categories: ((r.categories ?? []) as Row[]).map((row) => ({
			category: String(row.category ?? ''),
			sources: int(row.sources)
		})),
		languages: ((r.languages ?? []) as Row[]).map((row) => ({
			language: String(row.language ?? ''),
			sources: int(row.sources)
		})),
		posts: { total: int(posts.total), forwarded: int(posts.forwarded) },
		reach: {
			profiled: int(reach.profiled),
			subscribers: int(reach.subscribers),
			forwardShare: nullable(reach.forwardShare ?? reach.forwardshare)
		},
		daily: ((r.daily ?? []) as Row[]).map((row) => ({
			day: int(row.day),
			posts: int(row.posts),
			forwards: int(row.forwards)
		})),
		hourly: ((r.hourly ?? []) as Row[]).map((row) => ({
			hour: int(row.hour),
			posts: int(row.posts),
			forwards: int(row.forwards)
		})),
		feeds: ((r.feeds ?? []) as Row[]).map((row) => ({
			channelId: int(row.channelId ?? row.channelid),
			name: String(row.name ?? ''),
			posts: int(row.posts),
			sources: int(row.sources)
		})),
		topRecent: ranked(r.topRecent as Row[]),
		topAll: ranked(r.topAll as Row[]),
		untracked: ((r.untracked ?? []) as Row[]).map((row) => ({
			channelId: int(row.channelId ?? row.channelid),
			username: typeof row.username === 'string' && row.username ? row.username : null,
			title: String(row.title || row.username || row.channelId || ''),
			forwards: int(row.forwards),
			mentions: int(row.mentions),
			sources: int(row.sources)
		})),
		citations: {
			links: int(citations.links),
			mentions: int(citations.mentions),
			cited: int(citations.cited)
		},
		subscribers: (r.subscribers ?? {}) as unknown as Record<string, [number, number][]>
	};
}

export interface ChannelEngagement {
	channelId: number;
	/** Days the series covers. */
	days: number;
	/** Per day of publication (UTC), oldest first; today is left out. */
	series: EngagementDay[];
	/** Unix seconds of the first day with data, and of the first with a 24-hour reading. */
	since: number | null;
	since24: number | null;
	summary: Record<'week' | 'month', { current: EngagementFigures; previous: EngagementFigures }>;
}

export interface EngagementRank extends EngagementFigures {
	channelId: number;
	name: string;
	username: string | null;
	bias: string | null;
	subscribers: number | null;
}

const engagementFigures = (row: Row = {}): EngagementFigures => ({
	posts: int(row.posts),
	err: nullable(row.err),
	err24: nullable(row.err24),
	er: nullable(row.er)
});

/** ERR, ERR24 and ER of one channel per day, with 7- and 30-day summaries. */
export async function channelEngagement(channelId: number, days = 730): Promise<ChannelEngagement> {
	const r = await call<Row>('GET', '/newsmix/engagement', { channelId, days });
	const summary = (r.summary ?? {}) as Record<string, Record<string, Row>>;
	const period = (key: string) => ({
		current: engagementFigures(summary[key]?.current),
		previous: engagementFigures(summary[key]?.previous)
	});
	return {
		channelId: int(r.channelId ?? channelId),
		days: int(r.days ?? days),
		series: ((r.series ?? []) as Row[]).map((row) => ({
			day: int(row.day),
			posts: int(row.posts),
			viewed: int(row.viewed),
			views: int(row.views),
			interactions: int(row.interactions),
			sampled24: int(row.sampled24),
			views24: int(row.views24),
			subscribers: nullable(row.subscribers)
		})),
		since: nullable(r.since),
		since24: nullable(r.since24),
		summary: { week: period('week'), month: period('month') }
	};
}

/** Most frequent words of a channel's collected posts, biggest first. */
export async function channelWords(
	channelId: number,
	limit = 60
): Promise<{ words: { word: string; count: number; en?: string }[]; posts: number }> {
	const r = await call<{ words?: Row[]; posts?: number }>('GET', '/newsmix/words', {
		channelId,
		limit
	});
	return {
		words: (r.words ?? [])
			.map((row) => ({
				word: String(row.word ?? ''),
				count: int(row.count),
				en: typeof row.en === 'string' && row.en ? row.en : undefined
			}))
			.filter((row) => row.word),
		posts: int(r.posts)
	};
}

/** Monthly post counts over one channel's collected history, or all of Newsmix
 * when no channel is given, oldest first. */
export async function channelHistory(
	channelId?: number,
	range?: HistoryRange
): Promise<HistoryMonth[]> {
	const query: Row = {};
	if (channelId) query.channelId = channelId;
	if (range && range !== 'all') query.range = range;
	const r = await call<{ months?: Row[] }>('GET', '/newsmix/history', query);
	return (r.months ?? [])
		.map((row) => {
			const media = row.media as
				{ text?: number; image?: number; video?: number; gif?: number } | undefined;
			return {
				month: int(row.month),
				posts: int(row.posts),
				media: media
					? {
							text: int(media.text ?? 0),
							image: int(media.image ?? 0),
							video: int(media.video ?? 0),
							...(media.gif != null ? { gif: int(media.gif) } : {})
						}
					: null
			};
		})
		.filter((row) => row.month > 0)
		.sort((a, b) => a.month - b.month);
}

/** Every active source with posts in the last `days` days, best ERR first. */
export async function engagementRanking(): Promise<{ days: number; channels: EngagementRank[] }> {
	const r = await call<{ days?: number; channels?: Row[] }>('GET', '/newsmix/engagement');
	return {
		days: int(r.days ?? 30),
		channels: (r.channels ?? []).map((row) => ({
			...engagementFigures(row),
			channelId: int(row.channelId ?? row.channelid),
			name: String(row.name || row.username || row.channelId || ''),
			username: typeof row.username === 'string' && row.username ? row.username : null,
			bias: typeof row.bias === 'string' && row.bias ? row.bias : null,
			subscribers: nullable(row.subscribers)
		}))
	};
}
