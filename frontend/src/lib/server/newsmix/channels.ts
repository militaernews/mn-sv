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
import type { ChannelPage, ChannelSummary, Facet } from '#lib/newsmix/types.js';
import { channelLanguage } from '#lib/newsmix/languages.js';
import { parseBias } from '#lib/newsmix/regions.js';
import { effectiveCategory, isOfficial, postLanguages } from '#lib/newsmix/analysis.js';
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

function facets(values: (string | null)[]): Facet[] {
	const counts = new Map<string, number>();
	for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts.entries()]
		.map(([value, count]) => ({ value, count }))
		.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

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
	for (const row of graph.signals ?? []) {
		if (row.subscribers != null) subscribers.set(Number(row.channelId), row.subscribers);
	}

	const entries: IndexEntry[] = [];
	const byId = new Map<number, IndexEntry>();
	for (const row of rows) {
		const channelId = Number(row.channelId);
		if (!Number.isFinite(channelId) || byId.has(channelId)) continue;
		const name = (row.displayName || row.channelName || String(channelId)).trim();
		const username = row.username?.trim().replace(/^@/, '') || null;
		const summary = {
			channelId,
			name,
			username,
			region: row.bias?.trim() || null,
			regions: parseBias(row.bias),
			language: channelLanguage(
				username,
				row.language,
				postLanguages(row.postLanguages).map((item) => item.code)
			),
			category: effectiveCategory(row)?.value ?? null,
			official: isOfficial(row),
			cited: cited.get(channelId) ?? 0,
			posts: posts.get(channelId) ?? 0,
			subscribers: subscribers.get(channelId) ?? null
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
		regions: facets(entries.flatMap((entry) => entry.summary.regions)),
		languages: facets(entries.map((entry) => entry.summary.language)),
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

const byName = (a: IndexEntry, b: IndexEntry) =>
	a.summary.name.localeCompare(b.summary.name, 'de', { sensitivity: 'base' });

/** Filter and sort the index. Pure. */
export function filterIndex(entries: IndexEntry[], query: ChannelQuery): IndexEntry[] {
	const terms = fold(query.q).split(/\s+/).filter(Boolean);
	const matches = entries.filter(
		(entry) =>
			(!query.region ||
				entry.summary.regions.includes(query.region) ||
				entry.summary.region === query.region) &&
			(!query.lang || entry.summary.language === query.lang) &&
			terms.every((term) => entry.haystack.includes(term))
	);
	const score = (entry: IndexEntry) => {
		if (!terms.length) return 0;
		const first = terms[0];
		if (entry.title.split(/\s+/).some((word) => word === first)) return 3;
		if (entry.title.startsWith(first)) return 2;
		if (entry.title.includes(first)) return 1;
		return 0;
	};
	const compare: Record<ChannelQuery['sort'], (a: IndexEntry, b: IndexEntry) => number> = {
		cited: (a, b) => b.summary.cited - a.summary.cited || byName(a, b),
		posts: (a, b) => b.summary.posts - a.summary.posts || byName(a, b),
		name: byName,
		relevance: (a, b) => score(b) - score(a) || b.summary.cited - a.summary.cited || byName(a, b)
	};
	return matches.sort(compare[query.sort]);
}

/** File ids never change their storage key, so the mapping is kept for good. */
const avatarKeys = new Map<string, string | null>();
const MAX_AVATAR_KEYS = 20_000;

/** Stable same-origin avatar URLs for `fileIds`. The avatar endpoint redirects
 * to a signed storage URL, so the image URL itself never changes and browsers
 * and the CDN can cache it. */
export async function avatarUrls(
	fileIds: (string | null | undefined)[]
): Promise<Map<string, string>> {
	const ids = [...new Set(fileIds.filter((id): id is string => Boolean(id)))];
	const missing = ids.filter((id) => !avatarKeys.has(id));
	if (missing.length) {
		try {
			const files = await listFiles({ ids: missing });
			if (avatarKeys.size > MAX_AVATAR_KEYS) avatarKeys.clear();
			for (const id of missing) avatarKeys.set(id, null);
			for (const file of files) avatarKeys.set(String(file.id), file.key);
		} catch (err) {
			// Avatars are cosmetic; the list falls back to Telegram's userpics.
			logError('Could not resolve Newsmix avatars', err);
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
