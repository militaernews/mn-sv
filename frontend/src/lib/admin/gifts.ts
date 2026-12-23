/** What a gift code is and does: its state, what comes next, how fast it is used up and what an
 *  edit changes. Pure and testable; shared by the list, the detail page and the overview. */
import type { Columns } from './order.js';

/** What a code gives, how often and when. */
export interface GiftTerms {
	kind: string;
	days: number;
	/** Claim limit; 0 = unlimited. */
	maxUses: number;
	validFrom: number | null;
	validUntil: number | null;
}
export interface GiftLike extends GiftTerms {
	uses: number;
}
export interface GiftCode extends GiftLike {
	code: string;
	createdAt: number;
	lastClaimAt: number | null;
}

export const GIFT_STATES = ['active', 'scheduled', 'used-up', 'expired'] as const;
export type GiftStatus = (typeof GIFT_STATES)[number];

export function giftStatus(gift: GiftLike, now = Date.now()): GiftStatus {
	if (gift.validUntil !== null && now > gift.validUntil) return 'expired';
	if (gift.maxUses > 0 && gift.uses >= gift.maxUses) return 'used-up';
	if (gift.validFrom !== null && now < gift.validFrom) return 'scheduled';
	return 'active';
}

/** Claims left, or null when the code is unlimited. */
export function giftRemaining(gift: GiftLike): number | null {
	return gift.maxUses > 0 ? Math.max(0, gift.maxUses - gift.uses) : null;
}

/** Pass days a code handed out so far; a quota reset grants none. */
export function giftDaysGranted(gift: GiftLike): number {
	return gift.kind === 'reset' ? 0 : gift.uses * gift.days;
}

const DAY = 86_400_000;

/** Why a running code is worth a look now: it ends within three days, or a tenth of its places
 *  is left. A code for a handful of people is meant to run out. */
export function runningOut(gift: GiftLike, now: number): 'time' | 'places' | null {
	if (giftStatus(gift, now) !== 'active') return null;
	if (gift.validUntil !== null && gift.validUntil - now < 3 * DAY) return 'time';
	const left = giftRemaining(gift);
	return left !== null && gift.maxUses >= 10 && left / gift.maxUses <= 0.1 ? 'places' : null;
}

// The list

export interface GiftRow extends GiftCode {
	status: GiftStatus;
	left: number | null;
	/** Worth a look now. */
	soon: boolean;
}

export const giftRow = <T extends GiftCode>(gift: T, now: number): T & GiftRow => ({
	...gift,
	status: giftStatus(gift, now),
	left: giftRemaining(gift),
	soon: runningOut(gift, now) !== null
});

export const GIFT_COLUMNS = {
	created: { value: (gift) => gift.createdAt, first: 'descending' },
	code: { value: (gift) => gift.code, first: 'ascending' },
	claims: { value: (gift) => gift.uses, first: 'descending' },
	// Whatever is over has no end to wait for and comes last.
	ends: {
		value: (gift) =>
			gift.status === 'active' || gift.status === 'scheduled' ? gift.validUntil : null,
		first: 'ascending'
	}
} satisfies Columns<GiftRow>;

/** What all codes did so far, and what the running ones still have to give. */
export function giftTotals(rows: readonly GiftRow[]) {
	const active = rows.filter(({ status }) => status === 'active');
	return {
		active: active.length,
		left: active.reduce((sum, { left }) => sum + (left ?? 0), 0),
		open: active.filter(({ left }) => left === null).length,
		claims: rows.reduce((sum, { uses }) => sum + uses, 0),
		days: rows.reduce((sum, gift) => sum + giftDaysGranted(gift), 0)
	};
}

// One code over time

/** A year of bars is already unreadable. */
const MAX_CHART_DAYS = 120;

/** The UTC day buckets of a chart, gap-filled from the first to the last claim. */
export function chartDays(
	daily: { day: number; count: number }[],
	maxDays = MAX_CHART_DAYS
): { day: number; count: number }[] {
	if (!daily.length) return [];
	const sorted = [...daily].sort((a, b) => a.day - b.day);
	const counts = new Map(sorted.map((row) => [row.day, row.count]));
	const last = sorted.at(-1)!.day;
	const first = Math.max(sorted[0].day, last - (maxDays - 1) * DAY);
	const days: { day: number; count: number }[] = [];
	for (let day = first; day <= last; day += DAY) {
		days.push({ day, count: counts.get(day) ?? 0 });
	}
	return days;
}

const dayOf = (at: number) => Math.floor(at / DAY) * DAY;

/** Claims per day for as long as the code could be claimed, so days without any count too. */
export function claimSeries(
	gift: GiftCode,
	daily: { day: number; count: number }[],
	now: number
): { date: string; count: number }[] {
	if (!daily.length) return [];
	const start = dayOf(gift.validFrom ?? gift.createdAt);
	const end = dayOf(Math.min(now, gift.validUntil ?? now));
	const known = new Set(daily.map(({ day }) => day));
	const edges = [start, end]
		.filter((day) => !known.has(day) && day <= dayOf(now))
		.map((day) => ({ day, count: 0 }));
	return chartDays([...daily, ...edges]).map(({ day, count }) => ({
		date: new Date(day).toISOString().slice(0, 10),
		count
	}));
}

export type Outlook =
	/** Nobody claimed it lately. */
	| { kind: 'quiet' }
	/** The last place goes at this moment. */
	| { kind: 'full'; at: number }
	/** It ends with this many places left. */
	| { kind: 'left'; count: number }
	/** This many claims by the end of a code without a limit. */
	| { kind: 'total'; count: number };

/** How it goes on at the pace of the last seven days, or since the code works if that is less.
 *  Null where there is nothing to foresee. */
export function outlook(
	gift: GiftCode,
	claims: readonly { claimedAt: number }[],
	now: number
): Outlook | null {
	const left = giftRemaining(gift);
	if (giftStatus(gift, now) !== 'active' || gift.maxUses === 1) return null;
	if (left === null && gift.validUntil === null) return null;
	const since = Math.max(now - 7 * DAY, gift.validFrom ?? gift.createdAt);
	const recent = claims.filter(({ claimedAt }) => claimedAt >= since).length;
	if (!recent) return { kind: 'quiet' };
	// Half a day of claims says little about a whole one.
	const perDay = recent / Math.max(1, (now - since) / DAY);
	const more = gift.validUntil === null ? Infinity : (perDay * (gift.validUntil - now)) / DAY;
	if (left === null) return { kind: 'total', count: Math.round(gift.uses + more) };
	return more >= left
		? { kind: 'full', at: now + (left / perDay) * DAY }
		: { kind: 'left', count: Math.max(1, Math.round(left - more)) };
}

// The forms

/** The fields of a form as they are typed; times as `datetime-local` values. */
export interface GiftDraft {
	kind: string;
	days: number | null | undefined;
	maxUses: number | null | undefined;
	from: string;
	until: string;
}

/** The value for a datetime-local input, in the browser's local time. */
export function localInput(at: number | null): string {
	if (!at) return '';
	const date = new Date(at);
	const pad = (part: number) => String(part).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The moment such a value means in the browser, with the summer or winter time of that day. */
export function localTime(value: string): number | null {
	const at = value ? new Date(value).getTime() : NaN;
	return Number.isNaN(at) ? null : at;
}

export const draftOf = (gift: GiftTerms): GiftDraft => ({
	kind: gift.kind,
	days: gift.days,
	maxUses: gift.maxUses,
	from: localInput(gift.validFrom),
	until: localInput(gift.validUntil)
});

/** Another code like this one, for as long as that one was meant to run. */
export const repeatDraft = (gift: GiftCode, now: number): GiftDraft => ({
	...draftOf(gift),
	from: '',
	until:
		gift.validUntil === null
			? ''
			: localInput(now + gift.validUntil - (gift.validFrom ?? gift.createdAt))
});

/** What a draft means; null while a number is missing or out of range. The fields know only
 *  minutes, so a time nobody changed keeps the seconds of `before`. */
export function termsOf(draft: GiftDraft, before?: GiftTerms): GiftTerms | null {
	const { kind, days, maxUses, from, until } = draft;
	const whole = (value: number | null | undefined, least: number, most: number) =>
		Number.isInteger(value) && value! >= least && value! <= most;
	if (!whole(maxUses, 0, 1_000_000)) return null;
	if (kind !== 'reset' && !whole(days, 1, 90)) return null;
	const time = (typed: string, had: number | null | undefined) =>
		had && typed === localInput(had) ? had : localTime(typed);
	return {
		kind,
		days: kind === 'reset' ? (before?.kind === 'reset' ? before.days : 1) : days!,
		maxUses: maxUses!,
		validFrom: time(from, before?.validFrom),
		validUntil: time(until, before?.validUntil)
	};
}

/** The end comes before the start, so nobody could ever claim it. */
export const wrongWindow = ({
	validFrom,
	validUntil
}: Pick<GiftTerms, 'validFrom' | 'validUntil'>) =>
	validFrom !== null && validUntil !== null && validUntil <= validFrom;

export type Term = keyof GiftTerms;
const TERMS: readonly Term[] = ['kind', 'days', 'maxUses', 'validFrom', 'validUntil'];

/** What is different. The days of a usage reset mean nothing. */
export const changedTerms = (before: GiftTerms, after: GiftTerms): Term[] =>
	TERMS.filter(
		(term) => before[term] !== after[term] && !(term === 'days' && after.kind === 'reset')
	);

/** The fields the actions expect. Times go out in UTC, exact to the second. */
export function giftFields(code: string, terms: GiftTerms): Record<string, string> {
	const time = (at: number | null) => (at ? new Date(at).toISOString().slice(0, 19) : '');
	return {
		code,
		kind: terms.kind,
		days: String(terms.days),
		maxUses: String(terms.maxUses),
		validFrom: time(terms.validFrom),
		validUntil: time(terms.validUntil),
		tzOffset: '0'
	};
}

/** One-tap changes. Each says what it makes of the terms, or null where it changes nothing. */
export const QUICK = {
	start: (gift: GiftLike, now: number): GiftTerms | null =>
		giftStatus(gift, now) === 'scheduled' ? { ...gift, validFrom: null } : null,
	/** Another week, counted from now where the code is over. Without a free place it helps nobody. */
	longer: (gift: GiftLike, now: number): GiftTerms | null =>
		gift.validUntil === null || giftRemaining(gift) === 0
			? null
			: { ...gift, validUntil: Math.max(now, gift.validUntil) + 7 * DAY },
	more: (gift: GiftLike, now: number): GiftTerms | null =>
		gift.maxUses > 0 && giftStatus(gift, now) !== 'expired'
			? { ...gift, maxUses: Math.min(gift.maxUses + 10, 1_000_000) }
			: null,
	stop: (gift: GiftLike, now: number): GiftTerms | null =>
		['active', 'scheduled'].includes(giftStatus(gift, now))
			? {
					...gift,
					// A start that is still to come would lie behind the end.
					validFrom:
						gift.validFrom !== null && gift.validFrom >= now - 1000 ? null : gift.validFrom,
					validUntil: now - 1000
				}
			: null
} as const;
