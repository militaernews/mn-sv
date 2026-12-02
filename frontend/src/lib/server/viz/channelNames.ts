/** Fills in channel usernames that viz-rs does not know.
 *
 * Sightings imported from the old index carry no username, so their channels
 * looked private and linked to `t.me/c/...`. The newsmix channel list knows the
 * public handle of most of them, keyed by the same Bot API channel id.
 */
import type { Link, SearchHit } from '#lib/viz/SearchHit';
import { channelIndex } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

export type Usernames = ReadonlyMap<number, string>;

/** Channel id to public username, from the newsmix channel list; empty when it is unavailable. */
export async function knownUsernames(): Promise<Usernames> {
	try {
		const index = await channelIndex();
		const names = new Map<number, string>();
		for (const { summary } of index.entries) {
			if (summary.username) names.set(summary.channelId, summary.username);
		}
		return names;
	} catch (err) {
		logError('viz: channel usernames unavailable', err);
		return new Map();
	}
}

/** The link with its username filled in when viz-rs had none. Pure. */
export function withUsername<T extends Link>(link: T, names: Usernames): T {
	if (link.channel_username) return link;
	const username = names.get(Number(link.channel_id));
	return username ? { ...link, channel_username: username } : link;
}

/** Search hits with the usernames of their origin and backup posts filled in. Pure. */
export function hitsWithUsernames(hits: SearchHit[], names: Usernames): SearchHit[] {
	if (names.size === 0) return hits;
	return hits.map((hit) => ({
		...hit,
		origin: hit.origin && withUsername(hit.origin, names),
		backup: hit.backup && withUsername(hit.backup, names)
	}));
}
