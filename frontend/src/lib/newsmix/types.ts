/** A channel as the index, favourites and related lists show it. Public fields only. */
export interface ChannelSummary {
	channelId: number;
	name: string;
	username: string | null;
	region: string | null;
	language: string | null;
	/** Stable same-origin avatar URL, or null to fall back to Telegram's userpic. */
	avatar: string | null;
	/** Citations of this channel in collected posts. */
	cited: number;
	/** Posts collected from this channel. */
	posts: number;
}

export interface Facet {
	value: string;
	count: number;
}

export interface ChannelPage {
	items: ChannelSummary[];
	/** Matches for the whole query, not just this page. */
	total: number;
	offset: number;
	/** Offset of the next page, or null on the last one. */
	next: number | null;
}
