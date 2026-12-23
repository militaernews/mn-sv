/** What the catalogue already knows about a suggested channel: for whoever is about to send it in
 *  and for whoever decides about it. */
import type { Found } from '#lib/newsmix/form/lookup.js';
import type { Known } from '#lib/newsmix/review/cases.js';
import { fold } from '#lib/newsmix/query.js';
import { codeToFlag, isCountryCode, regionCodes } from '#lib/newsmix/regions.js';
import { findChannel, summarise, type ChannelIndex } from './channels.js';

/** Enough names to judge by; the rest is a number. */
const MOST = 4;
/** Channels with a similar name, and countries, worth a look. */
const FEW = 3;

interface Asked {
	channelId: number | null;
	username: string | null;
}
type Parts = Pick<ChannelIndex, 'byId' | 'entries' | 'graph'>;

const bare = (handle: string | null | undefined) =>
	handle?.trim().replace(/^@/, '').toLowerCase() || null;

/** The channel by id, or by handle when there is none: followed, or only known from posts. */
function identify(index: Parts, { channelId, username }: Asked) {
	const handle = bare(username);
	const entry =
		(channelId ? index.byId.get(channelId) : undefined) ??
		(handle ? findChannel(index as ChannelIndex, handle) : null) ??
		null;
	const rows = entry ? [] : index.graph.channels;
	const outside =
		(channelId ? rows.find((row) => Number(row.channelId) === channelId) : null) ??
		(handle ? rows.find((row) => bare(row.username) === handle) : null) ??
		null;
	return {
		entry,
		outside,
		id: channelId ?? entry?.summary.channelId ?? outside?.channelId ?? null
	};
}

/** How often each followed channel forwards or mentions `id`. */
function citers(index: Parts, id: number | null): Map<number, number> {
	const times = new Map<number, number>();
	if (id === null) return times;
	for (const edge of index.graph.edges) {
		if (edge.cited_id !== Number(id) || edge.citing_id === Number(id)) continue;
		times.set(edge.citing_id, (times.get(edge.citing_id) ?? 0) + edge.weight);
	}
	return times;
}
const total = (times: Map<unknown, number>) =>
	[...times.values()].reduce((sum, value) => sum + value, 0);
const ranked = <K>(times: Map<K, number>) => [...times].sort((a, b) => b[1] - a[1]);

/** For the review: is it listed, and who cites it? Pure. */
export function knownChannel(index: Parts, suggested: Asked): Known {
	const { entry, id } = identify(index, suggested);
	const times = citers(index, id);
	return {
		listed: entry ? { channelId: entry.summary.channelId, name: entry.summary.name } : null,
		citedBy: times.size,
		citations: total(times),
		most: ranked(times)
			.flatMap(([channelId, count]) => {
				const name = index.byId.get(channelId)?.summary.name;
				return name ? [{ channelId, name, times: count }] : [];
			})
			.slice(0, MOST)
	};
}

/** For the form: everything that saves typing or a suggestion that leads nowhere. */
export async function lookUp(
	index: ChannelIndex,
	{ name, ...asked }: Asked & { name: string | null }
): Promise<Found> {
	const { entry, outside, id } = identify(index, asked);
	const times = citers(index, id);
	const countries = new Map<string, number>();
	for (const [channelId, count] of times) {
		const code = regionCodes(index.byId.get(channelId)?.summary.region)[0];
		if (code && isCountryCode(code)) countries.set(code, (countries.get(code) ?? 0) + count);
	}
	const words = fold(name ?? '').trim();
	const similar =
		entry || words.length < 3
			? []
			: index.entries
					.filter((other) => other.title.includes(words))
					.sort((a, b) => b.summary.cited - a.summary.cited)
					.slice(0, FEW);
	const [listed, ...rest] = await summarise([...(entry ? [entry] : []), ...similar]).then((all) =>
		entry ? all : [null, ...all]
	);
	return {
		listed,
		own: !entry && Boolean(index.graph.routes?.some((route) => Number(route.toId) === id)),
		seen: outside && {
			channelId: Number(outside.channelId),
			name: outside.displayName || outside.channelName || String(outside.channelId),
			username: outside.username?.trim().replace(/^@/, '') || null
		},
		citedBy: times.size,
		citations: total(times),
		countries: ranked(countries)
			.slice(0, FEW)
			.map(([code]) => codeToFlag(code)),
		similar: rest.filter((channel) => channel !== null)
	};
}

/** The question the form asks, as `id`, `username` and `name` in an address. */
export function askedIn(query: URLSearchParams): Asked & { name: string | null } {
	const id = query.get('id') ?? '';
	return {
		channelId: /^-?\d{1,16}$/.test(id) ? Number(id) : null,
		username: query.get('username')?.slice(0, 80) || null,
		name: query.get('name')?.slice(0, 80) || null
	};
}
