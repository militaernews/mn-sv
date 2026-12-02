/** Where a channel's name links to wherever Newsmix lists it. */
export interface ChannelLink {
	href: string;
	/** True for Telegram itself: opened in a new tab. */
	external: boolean;
}

/** The Newsmix page of a tracked channel, by handle when it has one. */
export function channelPath(id: number, username: string | null): string {
	return `/newsmix/channel/${username ? `@${username}` : id}`;
}

/** Tracked sources open their Newsmix page; channels outside Newsmix open on
 * Telegram, or link nowhere without a public handle. */
export function channelLink(
	id: number,
	username: string | null,
	tracked = true
): ChannelLink | null {
	if (tracked) return { href: channelPath(id, username), external: false };
	if (username) return { href: `https://t.me/${username}`, external: true };
	return null;
}
