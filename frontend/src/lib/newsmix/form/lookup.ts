/** What Newsmix can tell about a channel somebody is about to send in, and how that gets into the
 *  form without overwriting what they typed. Pure. */
import type { ChannelSummary } from '../types.js';
import { cleanUsername, fullChannelId, type ChannelHint } from '../channelForm.js';

export interface Found {
	/** In Newsmix already, matched by id or handle. */
	listed: ChannelSummary | null;
	/** One of the feeds Newsmix publishes itself. */
	own: boolean;
	/** Not followed, but known from posts of channels that are. */
	seen: { channelId: number; name: string; username: string | null } | null;
	/** Followed channels that cite it. */
	citedBy: number;
	/** How often they did. */
	citations: number;
	/** Main countries of the channels that cite it as flags, the most frequent first. */
	countries: string[];
	/** Channels in Newsmix whose name or handle contains the name that was typed. */
	similar: ChannelSummary[];
}

export interface Identity {
	channelId?: string;
	channelName?: string;
	username?: string;
	invite?: string;
}
export type IdentityKey = keyof Identity;

/** What to ask the server about, as the query of the address; '' when there is nothing yet. Values
 *  that came from an earlier answer (`auto`) are no reason to ask again. */
export function questionFor(
	values: Identity,
	words = '',
	auto: ReadonlySet<IdentityKey> = new Set()
): string {
	const query = new URLSearchParams();
	const given = (key: IdentityKey) => (auto.has(key) ? '' : (values[key]?.trim() ?? ''));
	const id = given('channelId');
	if (/^-?\d{2,}$/.test(id)) query.set('id', fullChannelId(id));
	const username = cleanUsername(given('username'));
	if (username && /^\w{3,64}$/.test(username)) query.set('username', username);
	const name = given('channelName') || words.trim();
	if (name.length > 2) query.set('name', name.slice(0, 80));
	return query.toString();
}

/** What changes in the form when the pasted link becomes another one (or none): the new one goes
 *  in, the old one and everything that was filled in because of it goes out. */
export function takeOver(
	values: Identity,
	auto: ReadonlySet<IdentityKey>,
	hint: ChannelHint | null,
	before: ChannelHint | null
): Identity {
	const next: Identity = {};
	const [oldKey, oldValue] = Object.entries(before ?? {})[0] ?? [];
	const [key, value] = Object.entries(hint ?? {})[0] ?? [];
	if (key === oldKey && value === oldValue) {
		// Put in once more after the field was edited: it counts again.
		if (key && values[key as IdentityKey] !== value) next[key as IdentityKey] = value;
		return next;
	}
	if (oldKey && values[oldKey as IdentityKey] === oldValue) next[oldKey as IdentityKey] = '';
	if (!key || values[key as IdentityKey] !== value) for (const other of auto) next[other] = '';
	if (key) next[key as IdentityKey] = value;
	return next;
}

/** What the form gets from an answer: gaps are filled, values that were filled this way before
 *  follow, and what somebody typed or `emptied` stays. `auto` are the filled fields after that. */
export function fillIn(
	values: Identity,
	auto: ReadonlySet<IdentityKey>,
	seen: Found['seen'],
	emptied: ReadonlySet<IdentityKey> = new Set()
): { next: Identity; auto: Set<IdentityKey> } {
	const known: [IdentityKey, string][] = [
		['channelId', seen ? String(seen.channelId) : ''],
		['channelName', seen?.name ?? ''],
		['username', seen?.username ?? '']
	];
	const next: Identity = {};
	const filled = new Set<IdentityKey>();
	for (const [key, value] of known) {
		const now = values[key]?.trim() ?? '';
		if (!auto.has(key) && (now || !value || emptied.has(key))) continue;
		if (value) filled.add(key);
		if (value !== now) next[key] = value;
	}
	return { next, auto: filled };
}
