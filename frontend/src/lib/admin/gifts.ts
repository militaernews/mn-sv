/** Pure helpers for the gift-code admin pages: status, remaining claims,
 * chart days and datetime-local values. Shared by the list and the detail page. */

export interface GiftLike {
	kind: string;
	days: number;
	/** Claim limit; 0 = unlimited. */
	maxUses: number;
	uses: number;
	validFrom: number | null;
	validUntil: number | null;
}

export type GiftStatus = 'active' | 'scheduled' | 'expired' | 'used-up';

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

const DAY_MS = 86_400_000;
/** A year of bars is already unreadable; older claims roll into the first bar. */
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
	const first = Math.max(sorted[0].day, last - (maxDays - 1) * DAY_MS);
	const days: { day: number; count: number }[] = [];
	for (let day = first; day <= last; day += DAY_MS) {
		days.push({ day, count: counts.get(day) ?? 0 });
	}
	return days;
}

/** The value for a datetime-local input, in the browser's local time. */
export function localInput(at: number | null): string {
	if (!at) return '';
	const date = new Date(at);
	const pad = (part: number) => String(part).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
