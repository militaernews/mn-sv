/** What the network page knows beyond the shared view: which channels are Newsmix's own.
 *
 * Sources are forwarded into those channels by us, nobody cites them that way. Mixed up with
 * citations, our own feeds would come out as the most cited channels of the network. */
import type { NetworkView } from './types.js';

export interface NetworkMap extends NetworkView {
	/** Newsmix's own channels among `nodes`. */
	hubs: number[];
	/** The first so many entries of `edges` are routes into those channels, not citations. */
	routes: number;
}

export const EMPTY_MAP: NetworkMap = {
	nodes: [],
	edges: [],
	communities: [],
	bounds: { x: 0, y: 0, w: 0, h: 0 },
	totals: { channels: 0, links: 0, mentions: 0, forwards: 0 },
	hubs: [],
	routes: 0
};
