import type { Actions, PageServerLoad } from './$types';
import { historyRangeFrom } from '#lib/newsmix/history.js';
import { error, fail } from '@sveltejs/kit';
import {
	channelEngagement,
	channelHistory,
	channelWords,
	engagementRanking,
	getChannelDetail,
	postEvents,
	updateSource,
	type ChannelEngagement
} from '#lib/server/newsmix/newsmixApi';
import { cached } from '#lib/server/core/cache.js';
import { REACH } from '#lib/reach.js';
import { getReach } from '#lib/server/data/reach.js';
import { channelNote } from '#lib/newsmix/channelNotes.js';
import { logError } from '#lib/server/core/errorLog.js';
import { hasRight, requireRight } from '#lib/server/auth/viewer.js';
import { adminInfo } from '#lib/server/newsmix/visibility.js';
import {
	avatarUrls,
	buildIndex,
	channelIndex,
	findChannel,
	refreshChannels,
	summarise,
	type IndexEntry
} from '#lib/server/newsmix/channels.js';
import { channelProfile } from '#lib/newsmix/analysis.js';
import { rankPair } from '#lib/newsmix/compare.js';
import { rates, score } from '#lib/newsmix/reliability.js';

export interface CitationLink {
	channelId: number;
	name: string;
	username: string | null;
	citations: number;
	/** Stored avatar URL, when the channel has one. */
	avatar: string | null;
}

/** Citation links, related channels and the flagship's reach for one channel. */
function related(index: Awaited<ReturnType<typeof channelIndex>>, entry: IndexEntry) {
	const id = entry.summary.channelId;
	const incoming = new Map<number, number>();
	const outgoing = new Map<number, number>();
	let citing = 0;
	for (const edge of index.graph.edges) {
		const from = Number(edge.citing_id);
		const to = Number(edge.cited_id);
		const weight = Number(edge.weight);
		if (from === id) citing += weight;
		if (to === id && from !== id) incoming.set(from, (incoming.get(from) ?? 0) + weight);
		else if (from === id && to !== id) outgoing.set(to, (outgoing.get(to) ?? 0) + weight);
	}
	const links = (map: Map<number, number>): CitationLink[] =>
		[...map.entries()]
			.map(([otherId, citations]) => {
				const other = index.byId.get(otherId)?.summary;
				return {
					channelId: otherId,
					name: other?.name ?? String(otherId),
					username: other?.username ?? null,
					citations,
					avatar: null
				};
			})
			.sort((a, b) => b.citations - a.citations || a.name.localeCompare(b.name))
			.slice(0, 8);

	// Totals over every edge, not just the eight shown per direction.
	const totals = {
		incoming: [...incoming.values()].reduce((sum, value) => sum + value, 0),
		outgoing: [...outgoing.values()].reduce((sum, value) => sum + value, 0),
		citingChannels: incoming.size,
		citedChannels: outgoing.size
	};

	// Same country (or, without one, the same destination), best rated first. The
	// rating only orders the list; it never leaves the server.
	const regions = entry.summary.regions;
	const similar = index.entries
		.filter(
			(other) =>
				other !== entry &&
				(regions.length
					? other.summary.regions.some((region) => regions.includes(region))
					: (other.row.destination ?? null) === (entry.row.destination ?? null))
		)
		.sort(
			(a, b) =>
				Number(b.row.rating ?? 0) - Number(a.row.rating ?? 0) ||
				b.summary.cited - a.summary.cited ||
				a.summary.name.localeCompare(b.summary.name)
		)
		.slice(0, 6);

	return { incoming: links(incoming), outgoing: links(outgoing), citing, similar, totals };
}

/** Engagement figures; the page simply leaves the section out when they fail. */
async function loadEngagement(channelId: number): Promise<ChannelEngagement | null> {
	try {
		return await cached(`newsmix:engagement:${channelId}`, { ttlMs: 600_000, swr: true }, () =>
			channelEngagement(channelId)
		);
	} catch (err) {
		logError('newsmix channel page: engagement', err, { detail: { channel: channelId } });
		return null;
	}
}

export const load: PageServerLoad = async (event) => {
	const { params } = event;
	const isAdmin = hasRight(event, 'moderate');
	let index;
	try {
		index = await channelIndex();
	} catch (err) {
		logError('newsmix channel page', err, { detail: { channel: params.id } });
		error(503, 'Channels are unavailable right now');
	}

	let entry = findChannel(index, params.id);
	// Added since the snapshot was taken: ask the data API directly.
	if (!entry && /^-?\d+$/.test(params.id.trim())) {
		const row = await getChannelDetail(Number(params.id.trim())).catch(() => null);
		if (row) entry = buildIndex([row], index.graph).entries[0] ?? null;
	}
	if (!entry) error(404, 'Channel not found');

	const { row, summary } = entry;
	const links = related(index, entry);
	// Avatars for the channel itself and for everyone in its citation lists.
	const avatarIds = [
		entry.avatarFileId,
		...[...links.incoming, ...links.outgoing].map(
			(link) => index.byId.get(link.channelId)?.avatarFileId
		)
	].filter((id): id is string => !!id);
	const historyWindow = historyRangeFrom(event.url.searchParams.get('history'));
	const [avatars, similar, engagement, words, ranking, history, events] = await Promise.all([
		avatarUrls(avatarIds),
		summarise(links.similar),
		loadEngagement(summary.channelId),
		cached(`newsmix:words:${summary.channelId}`, { ttlMs: 600_000, swr: true }, () =>
			channelWords(summary.channelId)
		).catch(() => null),
		cached('newsmix:engagement', { ttlMs: 600_000, swr: true }, engagementRanking).catch(
			() => null
		),
		cached(
			`newsmix:history:${summary.channelId}:${historyWindow}`,
			{ ttlMs: 600_000, swr: true },
			() => channelHistory(summary.channelId, historyWindow)
		).catch(() => null),
		cached(`newsmix:events:${summary.channelId}`, { ttlMs: 120_000, swr: true }, () =>
			postEvents(summary.channelId)
		).catch(() => [])
	]);

	for (const link of [...links.incoming, ...links.outgoing]) {
		const fileId = index.byId.get(link.channelId)?.avatarFileId;
		link.avatar = fileId ? (avatars.get(fileId) ?? null) : null;
	}

	// Where this channel's figures sit among all channels and among the channels
	// sharing its language, for the two badges next to them.
	const current = engagement?.summary.month.current;
	const inLanguage = summary.language
		? index.entries.filter((other) => other.summary.language === summary.language)
		: [];
	const pair = (
		value: number | null | undefined,
		globalValues: (number | null)[],
		languageValues: (number | null)[]
	) => rankPair(value, globalValues, languageValues);
	const ranked = ranking?.channels ?? [];
	const rankedLanguage = summary.language
		? ranked.filter((row) => index.byId.get(row.channelId)?.summary.language === summary.language)
		: [];
	const ranks = {
		posts: pair(
			summary.posts,
			index.entries.map((other) => other.summary.posts),
			inLanguage.map((other) => other.summary.posts)
		),
		cited: pair(
			summary.cited,
			index.entries.map((other) => other.summary.cited),
			inLanguage.map((other) => other.summary.cited)
		),
		err: pair(
			current?.err,
			ranked.map((row) => row.err),
			rankedLanguage.map((row) => row.err)
		),
		err24: pair(
			current?.err24,
			ranked.map((row) => row.err24),
			rankedLanguage.map((row) => row.err24)
		),
		er: pair(
			current?.er,
			ranked.map((row) => row.er),
			rankedLanguage.map((row) => row.er)
		)
	};
	const isFlagship = summary.username?.toLowerCase() === 'militaernews';

	return {
		channel: {
			...summary,
			channelName: row.channelName,
			language: summary.language,
			invite: row.invite ?? null,
			description: row.description ?? null,
			avatar: entry.avatarFileId ? (avatars.get(entry.avatarFileId) ?? null) : null
		},
		note: channelNote(summary.username),
		// Category, official mark, topics, languages and the automated factuality score.
		profile: channelProfile(row, summary.name),
		// Rating, posting account, destination and flags never reach non-admins.
		admin: adminInfo(row as unknown as Record<string, unknown>, isAdmin),
		stats: { posts: summary.posts, cited: summary.cited, citing: links.citing, ...links.totals },
		// The editorial score is public on purpose; the measured signals sit next to it.
		reliability: {
			score: score(row.reliability),
			note: row.reliabilityNote?.trim() || null,
			at: row.reliabilityAt ?? null,
			signals: rates(
				index.graph.signals?.find((signal) => Number(signal.channelId) === summary.channelId)
			)
		},
		canRate: isAdmin,
		incoming: links.incoming,
		outgoing: links.outgoing,
		similar,
		engagement,
		words,
		history,
		historyRange: historyWindow,
		events,
		ranks,
		// Streamed: the flagship's live reach must not hold up the page.
		reach: isFlagship
			? getReach()
					.then((reach) => ({
						subscribers: reach.flagship,
						rank: REACH.rank,
						citationIndex: REACH.citationIndex,
						mentioningChannels: REACH.mentioningChannels,
						mentions: REACH.mentions,
						forwards: REACH.forwards,
						asOf: REACH.asOf
					}))
					.catch(() => null)
			: null
	};
};

export const actions: Actions = {
	/** Set or clear the editorial reliability score. Moderators only. */
	reliability: async (event) => {
		requireRight(event, 'moderate');
		const id = Number(event.params.id.trim());
		const form = await event.request.formData();
		const raw = String(form.get('channelId') ?? '');
		const channelId = Number.isInteger(id) ? id : Number(raw);
		if (!Number.isInteger(channelId)) return fail(400, { reliabilityError: true });
		const value = String(form.get('score') ?? '');
		const note = String(form.get('note') ?? '')
			.trim()
			.slice(0, 280);
		const rating = value ? score(value) : null;
		if (value && rating == null) return fail(400, { reliabilityError: true });
		try {
			await updateSource(channelId, {
				reliability: rating,
				reliability_note: rating ? note || null : null,
				reliability_at: rating ? new Date().toISOString() : null
			});
		} catch (err) {
			logError('newsmix reliability update', err, { detail: { channel: channelId } });
			return fail(502, { reliabilityError: true });
		}
		refreshChannels();
		return { reliabilitySaved: true };
	}
};
