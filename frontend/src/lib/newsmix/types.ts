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

/** One channel in the network view, laid out on a 1000×1000 canvas. */
export interface NetworkNode {
	id: number;
	name: string;
	username: string | null;
	region: string | null;
	language: string | null;
	posts: number;
	/** Mentions received from other tracked channels. */
	cited: number;
	/** Mentions of other tracked channels. */
	citing: number;
	/** Distinct channels mentioning this one. */
	citedBy: number;
	/** Influence, 0–100 (100 = most influential channel). */
	influence: number;
	reliability: number | null;
	/** Share of recent posts corroborated by other sources, or null with too few posts. */
	corroborated: number | null;
	/** Share of the channel's own posts (not forwards), 0–100, once crawled. */
	original: number | null;
	subscribers: number | null;
	x: number;
	y: number;
}

/** [from id, to id, forwards + mentions, forwards] */
export type NetworkEdge = [number, number, number, number];

export interface NetworkView {
	nodes: NetworkNode[];
	edges: NetworkEdge[];
	totals: { channels: number; links: number; mentions: number; forwards: number };
}
