/** Names on the image search page, in the reader's language. */
import { m } from '../paraglide/messages.js';
import type { Kind, Mode, Order, Trouble } from './search.js';
import { channelTitle, type Link } from './SearchHit.js';

export const channelName = (link: Link | null): string =>
	channelTitle(link, m.vizUnknown(), m.vizPrivate());

/** What the archive's collections are called. New ones show their own name. */
export function collectionName(name: string): string {
	if (!name) return m.vizEverything();
	if (name === 'memes') return m.vizMemes();
	return name.charAt(0).toUpperCase() + name.slice(1);
}

export function kindName(kind: Kind, mode: Mode): string {
	if (kind === 'same') return m.vizSame();
	if (kind === 'text') return m.vizInText();
	return mode === 'words' ? m.vizFits() : m.vizAlike();
}

export const ORDER_NAME: Record<Order, () => string> = {
	match: m.vizOrderMatch,
	oldest: m.vizOrderOldest,
	newest: m.vizOrderNewest
};

export const TROUBLE_TEXT: Record<Trouble, () => string> = {
	busy: m.vizBusy,
	file: m.vizBadFile,
	pass: m.vizNoPass,
	offline: m.vizOffline,
	down: m.vizDown
};
