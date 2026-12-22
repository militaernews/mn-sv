/** One post a result was seen in (see viz-rs README, API section). */
import { displayName } from '#lib/newsmix/names.js';

export interface Link {
	/** Bot API style id, e.g. -1001234567890. */
	channel_id: number;
	channel_username: string | null;
	/** Display name and avatar of the source, filled in by the site when Newsmix knows the channel. */
	channel_name?: string | null;
	channel_avatar?: string | null;
	message_id: number;
	posted_at: string;
}

export interface SearchHit {
	/** Media item id in viz-rs, used for the origin/repost history (paid feature). */
	item_id?: number;
	thumb_url: string;
	/** 1.0 for an exact hash/caption match, otherwise hash or CLIP similarity. */
	score: number;
	/** Earliest post in a source channel. */
	origin: Link | null;
	/** Earliest post in a backup channel. */
	backup: Link | null;
}

/** Private channels have no username; t.me/c/ takes the id without the -100 prefix. */
export function messageUrl(link: Link): string {
	if (link.channel_username) return `https://t.me/${link.channel_username}/${link.message_id}`;
	const internalId = String(link.channel_id).replace(/^-100/, '');
	return `https://t.me/c/${internalId}/${link.message_id}`;
}

export function channelLabel(link: Link | null): string {
	if (!link) return 'Unknown channel';
	return link.channel_username ? `@${link.channel_username}` : 'Private channel';
}

/** What to call a channel in a result: its display name (transliterated when needed), else its
 *  handle, else one of the two words for a channel without either. */
export function channelTitle(
	link: Link | null,
	unknown = 'Unknown channel',
	hidden = 'Private channel'
): string {
	if (!link) return unknown;
	const name = displayName(link.channel_name ?? '', link.channel_username);
	if (name) return name;
	return link.channel_username ? `@${link.channel_username}` : hidden;
}

/** The link shown first: the origin post, or the backup copy if the origin isn't indexed. */
export function primaryLink(hit: SearchHit): Link | null {
	return hit.origin ?? hit.backup;
}

/**
 * Thumbnails are served through this site, never from the backend's private
 * address: Firefox asks for a local-network permission when a page loads an
 * image from a tailnet host directly.
 */
export function proxyThumbUrl(thumbUrl: string, base = '/viz'): string {
	if (!thumbUrl || thumbUrl.startsWith('/')) return thumbUrl;
	try {
		const key = decodeURIComponent(new URL(thumbUrl).pathname.split('/').pop() ?? '');
		return key ? `${base}/api/thumbs/${encodeURIComponent(key)}` : thumbUrl;
	} catch {
		return thumbUrl;
	}
}

/**
 * Proxies every thumbnail and drops repeated results. The same media item can come
 * back more than once (e.g. seen in several collections), and the result grid is
 * keyed by thumbnail, so a duplicate would crash the page. The first, best-scored
 * hit wins.
 */
export function proxyThumbs(hits: SearchHit[], base = '/viz'): SearchHit[] {
	const seen = new Set<string>();
	const unique: SearchHit[] = [];
	for (const hit of hits) {
		const proxied = { ...hit, thumb_url: proxyThumbUrl(hit.thumb_url, base) };
		const key = hitKey(proxied);
		if (seen.has(key)) continue;
		seen.add(key);
		unique.push(proxied);
	}
	return unique;
}

/** thumb_url is content-addressed, so it's unique per result. */
export function hitKey(hit: SearchHit): string {
	return hit.thumb_url;
}
