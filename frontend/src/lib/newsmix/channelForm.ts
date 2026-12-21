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

/** What a pasted Telegram link or id tells us about a channel. */
export function parseChannelLink(raw: string): { channelId: string } | { username: string } | null {
	const link = raw.trim();
	if (!link) return null;
	const privateLink = link.match(/t\.me\/c\/(\d+)/);
	if (privateLink) return { channelId: `-100${privateLink[1]}` };
	const prefixed = link.match(/^-100(\d+)$/);
	if (prefixed) return { channelId: `-100${prefixed[1]}` };
	const digits = link.match(/^(\d+)$/);
	if (digits) return { channelId: `-100${digits[1]}` };
	const publicLink = link.match(/t\.me\/(?!c\/|\+|joinchat\/)([a-zA-Z0-9_]+)/);
	if (publicLink) return { username: publicLink[1] };
	const handle = link.match(/^@([a-zA-Z0-9_]+)$/);
	if (handle) return { username: handle[1] };
	return null;
}
