/** The review queue: what waits, what a suggestion would change and what comes next. Pure. */
import { regionCodes } from '../regions.js';

/** What the catalogue knows about a suggested channel. */
export interface Known {
	/** The channel is in Newsmix already. */
	listed: { channelId: number; name: string } | null;
	/** Followed channels that forward or mention it. */
	citedBy: number;
	/** How often they did. */
	citations: number;
	/** Those that did it most. */
	most: { channelId: number; name: string; times: number }[];
}

/** A channel somebody wants to see in Newsmix. */
export interface Creation {
	id: number;
	channelId: number | null;
	channelName: string;
	username: string | null;
	bias: string;
	invite: string | null;
	avatar: string | null;
	bloats: string[];
	submittedBy: string | null;
	createdAt: string;
	known: Known;
}

interface Version {
	channelName: string | null;
	username: string | null;
	bias: string | null;
	invite: string | null;
	avatar: string | null;
	/** Text filters; null when they are unknown (now) or stay as they are (suggested). */
	bloats: string[] | null;
}

/** A correction of a channel that is in Newsmix. Fields that stay are null in `proposed`. */
export interface Edit {
	id: number;
	channelId: number;
	submittedBy: string | null;
	createdAt: string;
	current: Version;
	proposed: Version & { avatarChanged: boolean };
}

export type Verdict = 'approved' | 'rejected';

interface Waiting {
	/** Unique across both kinds, short enough for an address. */
	key: string;
	name: string;
	username: string | null;
	avatar: string | null;
	submittedBy: string | null;
	/** Milliseconds since 1970, or null when the date is unknown. */
	sent: number | null;
}
export type Case =
	(Waiting & { kind: 'creation'; item: Creation }) | (Waiting & { kind: 'edit'; item: Edit });

/** Everything that waits, the longest first; what has no date comes last. */
export function casesOf(creations: readonly Creation[], edits: readonly Edit[]): Case[] {
	const sent = (value: string) => Date.parse(value) || null;
	const all: Case[] = [
		...creations.map((item) => ({
			kind: 'creation' as const,
			key: `new-${item.id}`,
			name: item.channelName,
			username: item.username,
			avatar: item.avatar,
			submittedBy: item.submittedBy,
			sent: sent(item.createdAt),
			item
		})),
		...edits.map((item) => ({
			kind: 'edit' as const,
			key: `edit-${item.id}`,
			name: item.current.channelName ?? String(item.channelId),
			username: item.current.username,
			avatar: item.current.avatar,
			submittedBy: item.submittedBy,
			sent: sent(item.createdAt),
			item
		}))
	];
	return all.sort((a, b) => (a.sent ?? Infinity) - (b.sent ?? Infinity) || 0);
}

/** Why a new channel cannot be added as it was sent in: the catalogue tells channels apart by
 *  their id, so there is no place for one without and none for a second one. */
export function obstacle(one: Case): 'no-id' | 'listed' | null {
	if (one.kind === 'edit') return null;
	const { channelId, known } = one.item;
	if (channelId === null) return 'no-id';
	return known.listed?.channelId === channelId ? 'listed' : null;
}

/** The case to open once `key` has left the queue: the one behind it, else the one before. */
export function nextAfter(
	before: readonly string[],
	left: readonly string[],
	key: string
): string | null {
	const at = before.indexOf(key);
	const around = [...before.slice(at + 1), ...before.slice(0, Math.max(0, at)).reverse()];
	return around.find((other) => left.includes(other)) ?? left[0] ?? null;
}

export interface TextChange {
	/** What both versions start with. */
	head: string;
	gone: string;
	come: string;
	/** What both versions end with. */
	tail: string;
}

/** The words that differ between two versions of a name or handle. */
export function textChange(from: string, to: string): TextChange {
	const words = (text: string) => text.match(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]/gu) ?? [];
	const a = words(from);
	const b = words(to);
	let start = 0;
	while (start < a.length && start < b.length && a[start] === b[start]) start++;
	let end = 0;
	while (
		end < a.length - start &&
		end < b.length - start &&
		a[a.length - 1 - end] === b[b.length - 1 - end]
	)
		end++;
	return {
		head: a.slice(0, start).join(''),
		gone: a.slice(start, a.length - end).join(''),
		come: b.slice(start, b.length - end).join(''),
		tail: a.slice(a.length - end).join('')
	};
}

export interface ListChange {
	value: string;
	state: 'stays' | 'new' | 'gone';
}

/** Two versions of a list as one: in the new order, with what drops out at the end. */
export function listChange(from: readonly string[], to: readonly string[]): ListChange[] {
	return [
		...to.map((value) => ({ value, state: from.includes(value) ? 'stays' : 'new' }) as const),
		...from
			.filter((value) => !to.includes(value))
			.map((value) => ({ value, state: 'gone' }) as const)
	];
}

export type Change =
	| { field: 'name' | 'username' | 'invite'; from: string | null; to: string }
	/** ISO codes, or free text where a region is stored that way. */
	| { field: 'region'; from: string[]; to: string[] }
	| { field: 'picture'; from: string | null; to: string | null }
	/** `from` is null when the filters in use could not be read. */
	| { field: 'filters'; from: string[] | null; to: string[] };

/** What a correction would really change, in the order of the form. */
export function changesOf({ current, proposed }: Edit): Change[] {
	const changes: Change[] = [];
	const text = (
		field: 'name' | 'username' | 'invite',
		from: string | null,
		to: string | null | undefined
	) => {
		if (to != null && to !== (from ?? '')) changes.push({ field, from, to });
	};
	text('name', current.channelName, proposed.channelName);
	text('username', current.username, proposed.username);
	if (proposed.bias != null) {
		const from = regionCodes(current.bias);
		const to = regionCodes(proposed.bias);
		if (from.join() !== to.join()) changes.push({ field: 'region', from, to });
	}
	text('invite', current.invite, proposed.invite);
	if (proposed.avatarChanged)
		changes.push({ field: 'picture', from: current.avatar, to: proposed.avatar });
	if (proposed.bloats) {
		const from = current.bloats;
		const same =
			from &&
			from.length === proposed.bloats.length &&
			proposed.bloats.every((one) => from.includes(one));
		if (!same) changes.push({ field: 'filters', from, to: proposed.bloats });
	}
	return changes;
}

/** Where a channel opens in Telegram. Invites are written by members, so only what can be an
 *  invite code becomes a link. */
export function telegramUrl(username: string | null, invite: string | null): string | null {
	const handle = username?.trim().replace(/^@/, '') ?? '';
	if (/^\w{1,64}$/.test(handle)) return `https://t.me/${handle}`;
	const code = (invite ?? '').trim().replace(/^https:\/\/t\.me\/(?:\+|joinchat\/)|^\+/, '');
	return /^[A-Za-z0-9_-]{6,64}$/.test(code) ? `https://t.me/+${code}` : null;
}

/** One's own suggestion and what became of it. */
export interface Submission {
	kind: 'creation' | 'edit';
	id: number;
	channelId: number | null;
	name: string | null;
	username: string | null;
	avatar: string | null;
	/** pending, approved or rejected. */
	status: string;
	createdAt: string;
	decidedAt: string;
}
