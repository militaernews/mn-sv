/** Where an editor invite stands for whoever opened it. Pure rules; the words are on the page. */
import type { Role } from '../rights.js';

/** What the server says about the invite and the visitor. */
export interface Invite {
	/** Neither accepted nor withdrawn nor out of date. */
	available: boolean;
	expiresAt: number;
	needsLogin: boolean;
	/** Signed in, but not with Telegram. */
	wrongProvider: boolean;
	/** Signed in with another account than the invited one. */
	wrongUser: boolean;
}

export type InviteState =
	/** Accepted a moment ago. */
	| 'welcome'
	/** Accepted earlier, in this browser. */
	| 'active'
	| 'expired'
	/** Accepted already or withdrawn; the server does not say which. */
	| 'closed'
	| 'signin'
	| 'google'
	| 'other'
	| 'ready';

export function inviteState(
	invite: Invite,
	{ accepted, role, now = Date.now() }: { accepted: boolean; role: Role; now?: number }
): InviteState {
	if (accepted) return 'welcome';
	// First whether it still works: nobody should sign in for an invite that is over.
	if (!invite.available) {
		const invited = !invite.needsLogin && !invite.wrongProvider && !invite.wrongUser;
		if (invited && (role === 'editor' || role === 'admin')) return 'active';
		return invite.expiresAt <= now ? 'expired' : 'closed';
	}
	if (invite.needsLogin) return 'signin';
	if (invite.wrongProvider) return 'google';
	return invite.wrongUser ? 'other' : 'ready';
}

/** When the access ends: with the invite, and 30 days after accepting it at the latest. */
export function accessEnds(expiresAt: number, now = Date.now()): number {
	return Math.min(expiresAt, now + 30 * 86_400_000);
}

/** The code in a link to an invite, wherever it stands in the text. */
export function inviteInLink(text: string): string | null {
	return /\/invite\/([A-Za-z0-9_-]{1,64})(?![A-Za-z0-9_-])/.exec(text)?.[1] ?? null;
}

/** The code in what was typed or pasted: the whole link, or only its last part. */
export function inviteCodeIn(text: string): string | null {
	const typed = text.trim();
	return inviteInLink(typed) ?? (/^(\d+|[A-Za-z0-9_-]{8,64})$/.test(typed) ? typed : null);
}
