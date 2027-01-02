/** The Newsmix channel index: one cached snapshot of every source plus its
 * citation figures, filtered, sorted and paginated on the server so the browser
 * only ever receives the page it shows.
 *
 * Everything here is non-personal registry data, so it is shared between
 * viewers in the in-memory cache. Internal fields (rating, accounts,
 * destinations) stay in the snapshot and never reach a summary. */
import { cached, invalidate } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { fold, PAGE_SIZE, type ChannelQuery } from '#lib/newsmix/query.js';
import { channelOrder } from '#lib/newsmix/sortChannels.js';
import type {
	ChannelFacets,
	ChannelPage,
	ChannelSummary,
	DrawnChannel,
	Facet
} from '#lib/newsmix/types.js';
import { tally } from '#lib/newsmix/groups.js';
import { channelLanguage } from '#lib/newsmix/languages.js';
import { canonicalBias, regionCodes } from '#lib/newsmix/regions.js';
import {
	CATEGORIES,
	effectiveCategory,
	isOfficial,
	postLanguages,
	topicsOf
} from '#lib/newsmix/analysis.js';
import { distance } from '#lib/suggest.js';
import {
	listFiles,
	listSources,
	network,
	type NetworkGraph,
	type SourceRow
} from './newsmixApi.js';

const TTL = 300_000;

export interface IndexEntry {
	row: SourceRow;
	summary: Omit<ChannelSummary, 'avatar'>;
	avatarFileId: string | null;
	/** Folded name, handle and description for search. */
	haystack: string;
	/** Folded name and handle, for ranking prefix matches first. */
	title: string;
}

export interface ChannelIndex {
	entries: IndexEntry[];
	byId: Map<number, IndexEntry>;
	regions: Facet[];
	languages: Facet[];
	kinds: Facet[];
	graph: NetworkGraph;
}

const EMPTY_GRAPH: NetworkGraph = { channels: [], edges: [], stats: [], signals: [] };

/** The citation graph, shared by the index, the network page and channel pages. */
export function citationGraph(): Promise<NetworkGraph> {
	return cached('newsmix:network', { ttlMs: TTL, swr: true }, network);
}

/** Every source row, cached. Rows include internal fields: server use only. */
export function allSources(): Promise<SourceRow[]> {
	return cached('newsmix:sources', { ttlMs: TTL, swr: true }, () => listSources());
}

/** Two weeks without a post, measured when the figures were taken: a crawler that stands still
 *  must not make every channel look silent. */
const QUIET = 14 * 86_400;

/** Build the index from raw rows. Pure, so it is unit-tested. */
export function buildIndex(rows: SourceRow[], graph: NetworkGraph): ChannelIndex {
	const cited = new Map<number, number>();
	for (const edge of graph.edges) {
		const id = Number(edge.cited_id);
		cited.set(id, (cited.get(id) ?? 0) + Number(edge.weight));
	}
	const posts = new Map(graph.stats.map((row) => [Number(row.channel_id), Number(row.posts)]));
	// The latest subscriber count: the profile crawl covers most channels, the
	// per-source signals fill in the rest (and win where both exist).
	const subscribers = new Map<number, number | null>();
	for (const row of rows) {
		if (row.subscribers != null) subscribers.set(Number(row.channelId), Number(row.subscribers));
	}
	const signals = new Map((graph.signals ?? []).map((row) => [Number(row.channelId), row]));
	for (const [id, row] of signals) {
		if (row.subscribers != null) subscribers.set(id, row.subscribers);
	}

	const entries: IndexEntry[] = [];
	const byId = new Map<number, IndexEntry>();
	for (const row of rows) {
		const channelId = Number(row.channelId);
		if (!Number.isFinite(channelId) || byId.has(channelId)) continue;
		const name = (row.displayName || row.channelName || String(channelId)).trim();
		const username = row.username?.trim().replace(/^@/, '') || null;
		const signal = signals.get(channelId);
		const last = signal?.lastPostAt ?? null;
		const summary = {
			channelId,
			name,
			username,
			region: canonicalBias(row.bias) || null,
			regions: regionCodes(row.bias),
			language: channelLanguage(
				username,
				row.language,
				postLanguages(row.postLanguages).map((item) => item.code)
			),
			category: effectiveCategory(row)?.value ?? null,
			official: isOfficial(row),
			cited: cited.get(channelId) ?? 0,
			posts: posts.get(channelId) ?? 0,
			subscribers: subscribers.get(channelId) ?? null,
			perDay: signal?.postsPerDay ?? null,
			quietSince: last && signal && signal.computedAt - last > QUIET ? last : null
		};
		const entry: IndexEntry = {
			row,
			summary,
			avatarFileId: row.avatarFileId ?? null,
			title: fold(`${name} ${row.channelName ?? ''} ${username ?? ''}`),
			haystack: fold(
				`${name} ${row.channelName ?? ''} ${username ?? ''} ${row.description ?? ''} ${channelId}`
			)
		};
		entries.push(entry);
		byId.set(channelId, entry);
	}
	return {
		entries,
		byId,
		// A channel filed under several countries counts for each of them.
		regions: tally(entries.flatMap((entry) => entry.summary.regions)),
		languages: tally(entries.map((entry) => entry.summary.language)),
		kinds: tally(entries.map((entry) => entry.summary.category)),
		graph
	};
}

/** The cached index. A missing citation graph only costs the figures, not the list. */
export function channelIndex(): Promise<ChannelIndex> {
	return cached('newsmix:index', { ttlMs: TTL, swr: true }, async () => {
		const [rows, graph] = await Promise.all([
			allSources(),
			citationGraph().catch((err) => {
				logError('Newsmix citation graph unavailable', err);
				return EMPTY_GRAPH;
			})
		]);
		return buildIndex(rows, graph);
	});
}

/** The channels that fit `query`, in no particular order. */
function matching(entries: readonly IndexEntry[], query: ChannelQuery): IndexEntry[] {
	const terms = fold(query.q).split(/\s+/).filter(Boolean);
	// Stored as a flag or as a code, depending on when the channel came in: both count.
	const [region] = regionCodes(query.region);
	return entries.filter(
		(entry) =>
			(!query.region || entry.summary.regions.includes(region ?? query.region)) &&
			(!query.lang || entry.summary.language === query.lang) &&
			(!query.kind || entry.summary.category === query.kind) &&
			(!query.official || entry.summary.official) &&
			terms.every((term) => entry.haystack.includes(term))
	);
}

/** Filter and sort the index. Pure. */
export function filterIndex(entries: IndexEntry[], query: ChannelQuery): IndexEntry[] {
	const first = fold(query.q).split(/\s+/).find(Boolean);
	const score = (entry: IndexEntry) => {
		if (!first) return 0;
		if (entry.title.split(/\s+/).some((word) => word === first)) return 3;
		if (entry.title.startsWith(first)) return 2;
		if (entry.title.includes(first)) return 1;
		return 0;
	};
	const order = channelOrder(query.sort === 'relevance' ? 'cited' : query.sort);
	return matching(entries, query).sort(
		(a, b) => (query.sort === 'relevance' ? score(b) - score(a) : 0) || order(a.summary, b.summary)
	);
}

/**
 * What the list can be narrowed to: for each choice, how many channels it would leave under the
 * other filters. The order is that of the whole index, so nothing jumps while somebody types.
 */
export function queryFacets(
	index: Pick<ChannelIndex, 'entries' | 'regions' | 'languages' | 'kinds'>,
	query: ChannelQuery
): ChannelFacets {
	const count = (all: readonly Facet[], values: (string | null)[]): Facet[] => {
		const left = new Map(tally(values).map((facet) => [facet.value, facet.count]));
		return all.map(({ value }) => ({ value, count: left.get(value) ?? 0 }));
	};
	const without = (patch: Partial<ChannelQuery>) =>
		matching(index.entries, { ...query, ...patch }).map((entry) => entry.summary);
	return {
		regions: count(
			index.regions,
			without({ region: '' }).flatMap((channel) => channel.regions)
		),
		languages: count(
			index.languages,
			without({ lang: '' }).map((channel) => channel.language)
		),
		kinds: count(
			// "Other" says little and comes last, however many there are.
			index.kinds.toSorted((a, b) => Number(a.value === 'other') - Number(b.value === 'other')),
			without({ kind: '' }).map((channel) => channel.category)
		).filter((facet) => (CATEGORIES as readonly string[]).includes(facet.value)),
		official: without({ official: true }).length
	};
}

/** The channels whose name or handle comes closest to a search that found nothing. Pure. */
export function nearestNames(entries: readonly IndexEntry[], q: string, limit = 3): IndexEntry[] {
	const words = fold(q)
		.split(/[^\p{L}\p{N}]+/u)
		.filter((word) => word.length > 2);
	if (!words.length) return [];
	const likeness = (entry: IndexEntry) => {
		const own = entry.title.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
		const best = words.map((word) =>
			Math.max(
				0,
				...own.map((other) => 1 - distance(word, other) / Math.max(word.length, other.length))
			)
		);
		return best.reduce((sum, value) => sum + value, 0) / best.length;
	};
	return entries
		.map((entry) => ({ entry, near: likeness(entry) }))
		.filter(({ near }) => near >= 0.6)
		.sort((a, b) => b.near - a.near || b.entry.summary.cited - a.entry.summary.cited)
		.slice(0, limit)
		.map(({ entry }) => entry);
}

/** Draws one channel from the list `query` describes, leaving out the ones just seen. Quiet
 *  channels are drawn only when nothing else is left. `random` is 0 to 1. Pure. */
export function drawFrom(
	entries: readonly IndexEntry[],
	query: ChannelQuery,
	seen: readonly number[],
	random: number
): { entry: IndexEntry; from: number } | null {
	const all = matching(entries, query);
	const fresh = all.filter((entry) => !seen.includes(entry.summary.channelId));
	const awake = fresh.filter((entry) => entry.summary.quietSince === null);
	const pool = awake.length ? awake : fresh.length ? fresh : all;
	const entry = pool[Math.min(pool.length - 1, Math.floor(random * pool.length))];
	return entry ? { entry, from: all.length } : null;
}

/** File ids never change their storage key, so the mapping is kept for good. */
const avatarKeys = new Map<string, string | null>();
/** When a missing or failed id may be asked for again; Infinity for ids that do not exist. */
const avatarRetries = new Map<string, number>();
const AVATAR_RETRY_MS = 60_000;
const MAX_AVATAR_KEYS = 20_000;
let avatarLookup: Promise<void> | null = null;

function needsAvatarLookup(id: string, now: number): boolean {
	if (!avatarKeys.has(id)) return true;
	if (avatarKeys.get(id)) return false;
	const retryAt = avatarRetries.get(id);
	return retryAt !== undefined && retryAt <= now;
}

/** Stable same-origin avatar URLs for `fileIds`. The avatar endpoint redirects
 * to a signed storage URL, so the image URL itself never changes and browsers
 * and the CDN can cache it. */
export async function avatarUrls(
	fileIds: (string | null | undefined)[]
): Promise<Map<string, string>> {
	const ids = [...new Set(fileIds.filter((id): id is string => Boolean(id)))];
	if (ids.some((id) => needsAvatarLookup(id, Date.now()))) {
		// Concurrent pages resolving overlapping channels share one backend lookup.
		for (;;) {
			const missing = ids.filter((id) => needsAvatarLookup(id, Date.now()));
			if (!missing.length) break;
			if (!avatarLookup) {
				avatarLookup = (async () => {
					try {
						const files = await listFiles({ ids: missing });
						if (avatarKeys.size > MAX_AVATAR_KEYS) {
							avatarKeys.clear();
							avatarRetries.clear();
						}
						for (const id of missing) {
							avatarKeys.set(id, null);
							avatarRetries.set(id, Infinity);
						}
						for (const file of files) {
							avatarKeys.set(String(file.id), file.key);
							avatarRetries.delete(String(file.id));
						}
					} catch (err) {
						// Avatars are cosmetic; the list falls back to Telegram's userpics.
						logError('Could not resolve Newsmix avatars', err);
						const retryAt = Date.now() + AVATAR_RETRY_MS;
						for (const id of missing) {
							avatarKeys.set(id, null);
							avatarRetries.set(id, retryAt);
						}
					}
				})().finally(() => {
					avatarLookup = null;
				});
			}
			await avatarLookup;
		}
	}
	const urls = new Map<string, string>();
	for (const id of ids) {
		const key = avatarKeys.get(id);
		if (key) urls.set(id, `/newsmix/api/avatar/${encodeURIComponent(key)}`);
	}
	return urls;
}

/** Summaries with avatar URLs for a handful of entries. */
export async function summarise(entries: IndexEntry[]): Promise<ChannelSummary[]> {
	const urls = await avatarUrls(entries.map((entry) => entry.avatarFileId));
	return entries.map((entry) => ({
		...entry.summary,
		avatar: entry.avatarFileId ? (urls.get(entry.avatarFileId) ?? null) : null
	}));
}

/** One page of the index for `query`. */
export async function queryChannels(
	query: ChannelQuery,
	offset = 0,
	limit = PAGE_SIZE
): Promise<ChannelPage> {
	const index = await channelIndex();
	const matches = filterIndex(index.entries, query);
	const start = Math.max(0, Math.min(offset, matches.length));
	const slice = matches.slice(start, start + limit);
	return {
		items: await summarise(slice),
		total: matches.length,
		offset: start,
		next: start + slice.length < matches.length ? start + slice.length : null
	};
}

/** One channel drawn from the list, with its description. Null when nothing fits. */
export async function drawChannel(
	query: ChannelQuery,
	seen: readonly number[]
): Promise<DrawnChannel | null> {
	const index = await channelIndex();
	const drawn = drawFrom(index.entries, query, seen, Math.random());
	if (!drawn) return null;
	const [channel] = await summarise([drawn.entry]);
	return {
		channel,
		description: drawn.entry.row.description?.trim() || null,
		topics: topicsOf(drawn.entry.row.topics),
		from: drawn.from
	};
}

/** Look a channel up by numeric id or @username. */
export function findChannel(index: ChannelIndex, raw: string): IndexEntry | null {
	const value = raw.trim();
	if (/^-?\d+$/.test(value)) return index.byId.get(Number(value)) ?? null;
	const username = value.replace(/^@/, '').toLowerCase();
	if (!username) return null;
	return index.entries.find((entry) => entry.summary.username?.toLowerCase() === username) ?? null;
}

/** Drop the cached snapshot after a write, so the change shows on the next load. */
export function refreshChannels(): void {
	invalidate('newsmix:sources');
	invalidate('newsmix:index');
	invalidate('newsmix:network-view');
}
