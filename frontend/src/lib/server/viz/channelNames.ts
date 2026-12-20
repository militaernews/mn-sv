/** Fills in what the channel list knows about a hit's source.
 *
 * viz-rs only stores a channel's username (if it had one when the post was
 * seen), so channels without one looked private and had no name at all. The
 * newsmix channel list knows display name, handle and avatar of most of them,
 * keyed by the same Bot API channel id. Avatars are resolved for the channels
 * actually shown, not for the whole list.
 */
import type { Link, SearchHit } from '#lib/viz/SearchHit';
import { avatarUrls, channelIndex } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

export interface ChannelInfo {
	name: string | null;
	username: string | null;
	/** Same-origin avatar URL, or null without one. */
	avatar: string | null;
}

export type ChannelDirectory = ReadonlyMap<number, ChannelInfo>;

/** Channel id to name, username and avatar, for the ids given; empty when the list is unavailable. */
export async function channelDirectory(ids: Iterable<number>): Promise<ChannelDirectory> {
	const wanted = new Set(Array.from(ids, Number));
	if (wanted.size === 0) return new Map();
	try {
		const index = await channelIndex();
		const entries = index.entries.filter((entry) => wanted.has(entry.summary.channelId));
		const urls = await avatarUrls(entries.map((entry) => entry.avatarFileId));
		return new Map(
			entries.map((entry) => [
				entry.summary.channelId,
				{
					name: entry.summary.name || null,
					username: entry.summary.username,
					avatar: entry.avatarFileId ? (urls.get(entry.avatarFileId) ?? null) : null
				}
			])
		);
	} catch (err) {
		logError('viz: channel directory unavailable', err);
		return new Map();
	}
}

/** Every channel id a hit links to. */
export function hitChannelIds(hits: SearchHit[]): number[] {
	const ids = new Set<number>();
	for (const hit of hits) {
		for (const link of [hit.origin, hit.backup]) {
			if (link) ids.add(Number(link.channel_id));
		}
	}
	return [...ids];
}

/** The link with its channel's name, username and avatar filled in. Pure. */
export function withChannel<T extends Link>(link: T, directory: ChannelDirectory): T {
	const info = directory.get(Number(link.channel_id));
	if (!info) return link;
	return {
		...link,
		channel_username: link.channel_username ?? info.username,
		channel_name: info.name,
		channel_avatar: info.avatar
	};
}

/** Search hits with the channels of their origin and backup posts filled in. Pure. */
export function hitsWithChannels(hits: SearchHit[], directory: ChannelDirectory): SearchHit[] {
	if (directory.size === 0) return hits;
	return hits.map((hit) => ({
		...hit,
		origin: hit.origin && withChannel(hit.origin, directory),
		backup: hit.backup && withChannel(hit.backup, directory)
	}));
}
