/** The access page: whom an entry means, who may do more than others, and what became of the
 *  invites. */
import type { Columns } from './order.js';
import type { Person } from './people.js';

export interface Identity {
	/** The way to sign in, as the form for a role names it. */
	provider: 'google' | 'telegram';
	value: string;
	/** The same as a sign-in records it. */
	subject: string;
}

/** Reads an email address or a Telegram ID, also in the form the lists here show it. */
export function readIdentity(text: string): Identity | null {
	const value = text.trim().replace(/^(email:|tg:\/\/user\?id=|tg:)/i, '');
	if (/^\d{1,15}$/.test(value) && Number(value) > 0) {
		const id = String(Number(value));
		return { provider: 'telegram', value: id, subject: `tg:${id}` };
	}
	if (value.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
		const email = value.toLowerCase();
		return { provider: 'google', value: email, subject: `email:${email}` };
	}
	return null;
}

/** An address needs no word that says what it is; a number does. */
export const plainSubject = (subject: string) => subject.replace(/^email:/, '');

/** Somebody who may do more than a pass allows. */
export interface Holder {
	subject: string;
	role: 'admin' | 'editor';
	/** Given by hand, built into the site, or for some time through a redeemed invite. */
	source: 'direct' | 'site' | 'invite';
	/** When the role was given, where that is known. */
	since: number | null;
	/** When the access through an invite ends. */
	until: number | null;
	/** The viewer. */
	self: boolean;
	/** The best known name; null when nobody signed in this way and no invite names them. */
	name: string | null;
	/** Null until the first sign-in. */
	uid: number | null;
	lastAt: number | null;
}

export const HOLDER_COLUMNS = {
	// Admins first; those of one role keep their order, the latest change first.
	role: { value: (holder) => holder.role, first: 'ascending' },
	name: { value: (holder) => holder.name ?? plainSubject(holder.subject), first: 'ascending' },
	seen: { value: (holder) => holder.lastAt, first: 'descending' }
} satisfies Columns<Holder>;

export const INVITE_STATES = ['open', 'used', 'expired', 'revoked'] as const;
export type InviteState = (typeof INVITE_STATES)[number];

export interface InviteTimes {
	createdAt: number;
	expiresAt: number;
	usedAt: number | null;
	revokedAt: number | null;
}

export const inviteState = (invite: InviteTimes, now: number): InviteState =>
	invite.usedAt
		? 'used'
		: invite.revokedAt
			? 'revoked'
			: invite.expiresAt <= now
				? 'expired'
				: 'open';

/** When an invite became what it is, or when an open one ends. */
export const inviteMoment = (invite: InviteTimes): number =>
	invite.usedAt ?? invite.revokedAt ?? invite.expiresAt;

const DAY = 86_400_000;
/** Access through an invite ends with the invite, after this time at the latest. */
export const INVITE_ACCESS_DAYS = 30;

/** Until when a redeemed invite makes somebody an editor. */
export const inviteAccessEnd = ({ usedAt, expiresAt }: InviteTimes): number | null =>
	usedAt ? Math.min(expiresAt, usedAt + INVITE_ACCESS_DAYS * DAY) : null;

/** Open invites first, the one that ends soonest on top; then the others, the latest first. */
export function inviteOrder<T extends InviteTimes & { state: InviteState }>(
	invites: readonly T[]
): T[] {
	return invites.toSorted((a, b) => {
		if (a.state === 'open' && b.state === 'open') return a.expiresAt - b.expiresAt;
		if (a.state === 'open' || b.state === 'open') return a.state === 'open' ? -1 : 1;
		return inviteMoment(b) - inviteMoment(a);
	});
}

/** Handle or address: what tells two people of the same name apart. */
export const contactOf = (person: Pick<Person, 'username' | 'email' | 'telegramId' | 'uid'>) =>
	person.username
		? `@${person.username}`
		: (person.email ?? (person.telegramId ? `tg:${person.telegramId}` : `#${person.uid}`));
