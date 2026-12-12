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

/** Every channel opens its Newsmix page first; Telegram is linked from there. */
export function channelLink(id: number, username: string | null): ChannelLink {
	return { href: channelPath(id, username), external: false };
}
