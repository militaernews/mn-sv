/** Reliability of a Newsmix source: an editorial score set by the Newsmix team,
 * shown next to measured signals so readers can check it against the data.
 * Shared by server and browser. */

/** Scores run from 1 (unreliable) to 5 (very reliable). */
export const RELIABILITY_SCORES = [1, 2, 3, 4, 5] as const;
export type ReliabilityScore = (typeof RELIABILITY_SCORES)[number];

/** Below this many posts in the window, rates are too noisy to show. */
export const MIN_POSTS_FOR_RATES = 10;

export interface Signals {
	posts: number;
	corroborated: number;
	sourced: number;
	windowDays: number;
	computedAt: number;
	subscribers?: number | null;
	postsPerDay?: number | null;
	/** Share of the latest posts that are forwards, 0–1. */
	forwardShare?: number | null;
	lastPostAt?: number | null;
	/** When the channel started (its first message still there), unix seconds. */
	createdAt?: number | null;
	/** Invite link of a private channel, found in its posts and checked, and when. */
	inviteLink?: string | null;
	inviteFetchedAt?: number | null;
}

export interface SignalRates {
	posts: number;
	windowDays: number;
	/** Share of posts corroborated by another tracked source, 0–100, or null with too few posts. */
	corroborated: number | null;
	/** Share of posts that link to a source, 0–100, or null with too few posts. */
	sourced: number | null;
	computedAt: number;
	/** Share of the latest posts that are the channel's own (not forwards), 0–100. */
	original: number | null;
	subscribers: number | null;
	postsPerDay: number | null;
	lastPostAt: number | null;
	createdAt: number | null;
	inviteLink: string | null;
	inviteFetchedAt: number | null;
}

/** A valid score, or null for anything else (unset, out of range, garbage). */
export function score(value: unknown): ReliabilityScore | null {
	const number = Number(value);
	return value != null && value !== '' && Number.isInteger(number) && number >= 1 && number <= 5
		? (number as ReliabilityScore)
		: null;
}

/** Only Telegram invite links are shown as links. */
export function inviteUrl(value: unknown): string | null {
	return typeof value === 'string' && /^https:\/\/t\.me\/(\+|joinchat\/)[\w-]{10,40}$/.test(value)
		? value
		: null;
}

const finite = (value: number | null | undefined) =>
	value != null && Number.isFinite(value) ? value : null;

/** Percentages for the signals. Rates from too few posts are null; with nothing
 * measured at all the result is null. */
export function rates(signals: Signals | null | undefined): SignalRates | null {
	if (!signals) return null;
	const enough = signals.posts >= MIN_POSTS_FOR_RATES;
	const percent = (part: number) => (enough ? Math.round((part / signals.posts) * 100) : null);
	const share = finite(signals.forwardShare);
	const result: SignalRates = {
		posts: signals.posts,
		windowDays: signals.windowDays,
		corroborated: percent(signals.corroborated),
		sourced: percent(signals.sourced),
		computedAt: signals.computedAt,
		original: share == null ? null : Math.round((1 - Math.min(1, Math.max(0, share))) * 100),
		subscribers: finite(signals.subscribers),
		postsPerDay: finite(signals.postsPerDay),
		lastPostAt: finite(signals.lastPostAt),
		createdAt: finite(signals.createdAt),
		inviteLink: inviteUrl(signals.inviteLink),
		inviteFetchedAt: finite(signals.inviteFetchedAt)
	};
	const measured =
		result.corroborated != null ||
		result.original != null ||
		result.subscribers != null ||
		result.postsPerDay != null;
	return measured ? result : null;
}

/** Diverging blue (reliable) ↔ red (unreliable) with a grey midpoint. */
const SCORE_COLORS: Record<ReliabilityScore, string> = {
	1: '#dc3c3d',
	2: '#f18a59',
	3: '#9c9c9c',
	4: '#6aabf1',
	5: '#257de0'
};

export const scoreColor = (value: ReliabilityScore | null) =>
	value ? SCORE_COLORS[value] : 'transparent';
