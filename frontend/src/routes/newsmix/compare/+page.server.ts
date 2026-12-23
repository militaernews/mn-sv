import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { hasRight } from '#lib/server/auth/viewer.js';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import {
	channelIndex,
	findChannel,
	summarise,
	type IndexEntry
} from '#lib/server/newsmix/channels.js';
import { channelHistory, engagementRanking } from '#lib/server/newsmix/newsmixApi.js';
import {
	connection,
	OPEN_FIGURES,
	opponents,
	starts,
	versusRows
} from '#lib/server/newsmix/versus.js';

/** Posts per month of one channel, from the same snapshot as its own page. */
const months = (channelId: number) =>
	cached(`newsmix:history:${channelId}:all`, { ttlMs: 600_000, swr: true }, () =>
		channelHistory(channelId, 'all')
	);

/** Picks two channels to put side by side; every channel is offered in the selectors. The page
 *  is open to all, what goes beyond the public figures needs the pass of the channel pages. */
export const load: PageServerLoad = async (event) => {
	const index = await channelIndex().catch((err) => {
		logError('newsmix compare page', err);
		error(503, 'Channels are unavailable right now');
	});
	const inside = hasRight(event, 'apps');
	const query = event.url.searchParams;
	const a = findChannel(index, query.get('a') ?? '');
	const other = findChannel(index, query.get('b') ?? '');
	const b = other === a ? null : other;

	const side = async (entry: IndexEntry | null) => {
		if (!entry) return null;
		const [summary] = await summarise([entry]);
		return { ...summary, description: (inside && entry.row.description?.trim()) || null };
	};
	const base = {
		inside,
		a: await side(a),
		b: await side(b),
		options: index.entries
			.map(({ summary }) => ({
				channelId: summary.channelId,
				name: summary.name,
				username: summary.username,
				language: summary.language,
				region: summary.regions[0] ?? null,
				quiet: summary.quietSince !== null
			}))
			.sort((x, y) => x.name.localeCompare(y.name, 'de', { sensitivity: 'base' }))
	};
	const nothing = { rows: [], links: null, history: null, matches: [], starts: [] };

	if (!a || !b) {
		const picked = a ?? b;
		return picked
			? { ...base, ...nothing, matches: await opponents(index, picked) }
			: { ...base, ...nothing, starts: await starts(index) };
	}

	const pair = [a.summary.channelId, b.summary.channelId] as const;
	if (!inside) return { ...base, ...nothing, rows: versusRows(index, [], ...pair, OPEN_FIGURES) };

	const [ranking, links] = await Promise.all([
		cached('newsmix:engagement', { ttlMs: 600_000, swr: true }, engagementRanking).catch(
			() => null
		),
		connection(index, ...pair)
	]);
	return {
		...base,
		...nothing,
		rows: versusRows(index, ranking?.channels ?? [], ...pair),
		links,
		// Streamed: the figures do not wait for two histories.
		history: Promise.all(pair.map(months)).catch((err) => {
			logError('newsmix compare page: history', err, { detail: { a: pair[0], b: pair[1] } });
			return null;
		})
	};
};
