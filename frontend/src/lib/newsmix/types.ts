/** A channel as the index, favourites and related lists show it. Public fields only. */
export interface ChannelSummary {
	channelId: number;
	name: string;
	username: string | null;
	/** The channel's countries in their stored canonical form, primary first. */
	region: string | null;
	/** The ISO codes of `region`, primary first; legacy free text stays as stored. */
	regions: string[];
	language: string | null;
	/** Primary category (editors' or suggested), see `#lib/newsmix/analysis.js`. */
	category: string | null;
	/** An official account (government, armed forces, ministry …). */
	official: boolean;
	/** Stable same-origin avatar URL, or null to fall back to Telegram's userpic. */
	avatar: string | null;
	/** Citations of this channel in collected posts. */
	cited: number;
	/** Posts collected from this channel. */
	posts: number;
	/** Latest logged subscriber count, or null when the channel was never crawled. */
	subscribers: number | null;
	/** Posts per day, or null when the channel was never measured. */
	perDay: number | null;
	/** Unix seconds of the last post when nothing came for two weeks, else null. */
	quietSince: number | null;
}

export interface Facet {
	value: string;
	count: number;
}

/** What the list can be narrowed to, with how many channels each choice would leave. */
export interface ChannelFacets {
	regions: Facet[];
	languages: Facet[];
	/** Kinds of channels, see `CATEGORIES` in `analysis.ts`. */
	kinds: Facet[];
	official: number;
}

/** One channel drawn from the list, with enough about it to decide whether to open it. */
export interface DrawnChannel {
	channel: ChannelSummary;
	description: string | null;
	topics: string[];
	/** Channels it was drawn from. */
	from: number;
}

/** A channel to add to the favourites. */
export interface ChannelIdea {
	channel: ChannelSummary;
	/** How many of the favourites cite it; 0 when it is only a popular one. */
	by: number;
}

/** One month of a channel's collected history. */
export interface HistoryMonth {
	/** Unix seconds of the month's first day. */
	month: number;
	posts: number;
	/** Posts by what they carried, when the API knows. */
	media?: { text: number; image: number; video: number; gif?: number } | null;
}

export interface ChannelPage {
	items: ChannelSummary[];
	/** Matches for the whole query, not just this page. */
	total: number;
	offset: number;
	/** Offset of the next page, or null on the last one. */
	next: number | null;
}

/** One channel in the network view, placed by the server's bubble layout. */
export interface NetworkNode {
	id: number;
	name: string;
	username: string | null;
	region: string | null;
	/** The ISO codes of `region`, primary first; legacy free text stays as stored. */
	regions: string[];
	language: string | null;
	category: string | null;
	official: boolean;
	/** Stable same-origin avatar URL, or null to show the initial. */
	avatar: string | null;
	/** False for crawled sources that are not forwarded into any Newsmix feed. */
	inFeeds: boolean;
	/** False for channels outside the catalogue, known only from links. */
	tracked: boolean;
	posts: number;
	/** Forwards and mentions received from other channels in the network. */
	cited: number;
	/** Forwards and mentions of other channels in the network. */
	citing: number;
	/** Distinct channels linking to this one. */
	citedBy: number;
	/** Influence, 0–100 (100 = most influential channel). */
	influence: number;
	reliability: number | null;
	/** Share of recent posts corroborated by other sources, or null with too few posts. */
	corroborated: number | null;
	/** Share of the channel's own posts (not forwards), 0–100, once crawled. */
	original: number | null;
	subscribers: number | null;
	/** Index into `NetworkView.communities`, or -1 for loosely linked channels. */
	community: number;
	x: number;
	y: number;
}

/** Channels that forward or mention each other a lot. */
export interface NetworkCommunity {
	id: number;
	/** The community's most influential channel; it names the community. */
	lead: number;
	size: number;
	/** Forwards and mentions between members. */
	internal: number;
	/** Soft outline around the members, as an SVG path. */
	path: string;
	/** Where the label sits: above the outline. */
	labelX: number;
	labelY: number;
}

/** [from id, to id, forwards + mentions, forwards] */
export type NetworkEdge = [number, number, number, number];

export interface NetworkView {
	nodes: NetworkNode[];
	edges: NetworkEdge[];
	communities: NetworkCommunity[];
	/** Layout box the nodes sit in. */
	bounds: { x: number; y: number; w: number; h: number };
	totals: { channels: number; links: number; mentions: number; forwards: number };
}
