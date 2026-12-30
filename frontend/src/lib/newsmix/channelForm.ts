/** Shared rules for submitting and editing a channel. Browser-safe: the same
 * schema validates in the form and again on the server. Messages are looked up
 * when a check fails, so they follow the viewer's language. */
import * as v from 'valibot';
import { m } from '#lib/paraglide/messages.js';
import { isCategory } from './analysis.js';

const USERNAME = /^@?[a-zA-Z0-9_]{1,64}$/;

const username = v.pipe(
	v.optional(v.string(), ''),
	v.trim(),
	v.check(
		(value) => !value || USERNAME.test(value),
		() => m.nmErrUsername()
	)
);

const shared = {
	channelName: v.pipe(
		v.string(),
		v.trim(),
		v.minLength(1, () => m.nmErrName())
	),
	username,
	bias: v.pipe(
		v.string(),
		v.minLength(1, () => m.nmErrRegion())
	),
	invite: v.optional(v.pipe(v.string(), v.trim()), ''),
	bloats: v.optional(v.array(v.pipe(v.string(), v.trim(), v.minLength(1))), [])
};

/** Private channels (no username) can only be joined through an invite link. */
const hasInviteOrUsername = (data: { username: string; invite: string }) =>
	Boolean(data.username.trim() || data.invite.trim());

export const newChannelSchema = v.pipe(
	v.object({
		channelId: v.pipe(
			v.string(),
			v.trim(),
			v.minLength(1, () => m.nmErrChannelId()),
			v.regex(/^-?\d+$/, () => m.nmErrChannelIdFormat())
		),
		...shared
	}),
	v.forward(
		v.partialCheck([['username'], ['invite']], hasInviteOrUsername, () => m.nmErrInvite()),
		['invite']
	)
);

export const editChannelSchema = v.pipe(
	v.object({
		...shared,
		// Current file id, '' to remove, or absent/unchanged when the form has no picture field.
		avatar: v.optional(v.pipe(v.string(), v.trim()), ''),
		// Admin-only fields; ignored on the server unless the requester may moderate.
		displayName: v.optional(v.pipe(v.string(), v.trim()), ''),
		description: v.optional(v.pipe(v.string(), v.trim()), ''),
		rating: v.optional(v.pipe(v.string(), v.trim()), ''),
		destination: v.optional(v.pipe(v.string(), v.trim()), ''),
		isActive: v.optional(v.boolean(), false),
		isSpread: v.optional(v.boolean(), true),
		// Category key or '' to leave it to the automated suggestion.
		category: v.optional(
			v.pipe(
				v.string(),
				v.trim(),
				v.check((value) => !value || isCategory(value))
			),
			''
		),
		// 'yes', 'no' or '' to leave it to the automated suggestion.
		official: v.optional(v.picklist(['', 'yes', 'no']), ''),
		// Editorial reliability: 1-5 or '' for unrated, with a short public reason.
		reliability: v.optional(v.picklist(['', '1', '2', '3', '4', '5']), ''),
		reliabilityNote: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(300)), '')
	}),
	v.forward(
		v.partialCheck([['username'], ['invite']], hasInviteOrUsername, () => m.nmErrInvite()),
		['invite']
	)
);

/** What an edit form's picture says about the channel's current one: null when it stays,
 *  '' when it is to be removed, otherwise the file id that replaces it. */
export function nextAvatar(
	submitted: string | null | undefined,
	current: string | null | undefined
): string | null {
	if (submitted == null) return null;
	const value = submitted.trim();
	const existing = current?.trim() || null;
	if (!value) return existing ? '' : null;
	return value === existing ? null : value;
}

/** "@name" → "name"; empty → null. */
export function cleanUsername(value: string | null | undefined): string | null {
	return value?.trim().replace(/^@/, '') || null;
}

/** Full invite links, "+hash" and bare hashes all become the bare hash. */
export function cleanInvite(value: string | null | undefined): string | null {
	const invite = value?.trim();
	if (!invite) return null;
	const link = invite.match(/t\.me\/(?:\+|joinchat\/)([A-Za-z0-9_-]+)/);
	if (link) return link[1];
	return invite.replace(/^\+/, '') || null;
}

/** What a link, handle or number says about a channel. */
export type ChannelHint = { channelId: string } | { username: string } | { invite: string };

/** Paths of t.me that lead to something other than a channel. */
const OTHER_LINKS =
	/^(?:add\w+|bg|boost|c|confirmphone|contact|giftcode|invoice|iv|joinchat|login|m|nft|proxy|setlanguage|share|socks|stars_topup)$/i;

/** A channel id the way Newsmix stores it: "-100" and at least ten digits. Telegram's own apps
 *  show it without that prefix. Shorter numbers stay as they are. */
export function fullChannelId(value: string): string {
	const digits = value.trim().replace(/^-/, '');
	if (/^100\d{10,}$/.test(digits)) return `-${digits}`;
	if (/^\d{10,12}$/.test(digits)) return `-100${digits}`;
	return value.trim();
}

/** Reads what people have at hand: a link to the channel, to one of its posts or to its place in
 *  Telegram's web version, an invite, an @handle or an id. Null for everything else. */
export function readChannel(raw: string): ChannelHint | null {
	const text = raw.trim();
	const named = (name: string | null | undefined): ChannelHint | null =>
		name && /^\w{1,64}$/.test(name) && !OTHER_LINKS.test(name) ? { username: name } : null;

	if (/^-?\d+$/.test(text)) return { channelId: fullChannelId(text) };
	if (/^@\w+$/.test(text)) return named(text.slice(1));

	const web = text.match(/web\.telegram\.org\/\S*?#(-?\d+|@\w+)/i)?.[1];
	if (web) return web.startsWith('@') ? named(web.slice(1)) : { channelId: fullChannelId(web) };

	const app = text.match(/\btg:(?:\/\/)?(resolve|join|privatepost)\?(\S+)/i);
	if (app) {
		const part = new URLSearchParams(app[2]);
		if (part.has('channel')) return { channelId: `-100${part.get('channel')}` };
		return part.get('invite') ? { invite: part.get('invite')! } : named(part.get('domain'));
	}

	const path = text.match(/\b(?:t|telegram)\.(?:me|dog)\/([^\s?#]+)/i)?.[1].split('/');
	if (path) {
		if (path[0] === 'c' && /^\d+$/.test(path[1] ?? '')) return { channelId: `-100${path[1]}` };
		const invite = path[0] === 'joinchat' ? path[1] : path[0].match(/^\+(.+)/)?.[1];
		if (invite) return /^[\w-]+$/.test(invite) ? { invite } : null;
		return named(path[0] === 's' ? path[1] : path[0]);
	}
	return named(text.match(/\b([a-z]\w{3,63})\.t\.me\b/i)?.[1]);
}
