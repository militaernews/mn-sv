/** What the account needs right now. Pure rules; the words are in `NextStep.svelte`. */

export interface AccountState {
	plan: string;
	provider: 'telegram' | 'google';
	/** End of the pass in milliseconds, 0 without one. */
	exp: number;
	/** The daily limit, for plans that have one. */
	daily: { remaining: number } | null;
}

export type StepId = 'limit' | 'renew' | 'telegram';

/** From here on the end of a pass is worth mentioning. */
export const SOON = 5 * 86_400_000;

/** The most urgent first. Empty when there is nothing the account needs. */
export function nextSteps(account: AccountState, now = Date.now()): StepId[] {
	const { plan, provider, exp, daily } = account;
	const bought = plan === 'pro' || plan === 'max';
	const steps: [StepId, boolean][] = [
		['limit', daily?.remaining === 0],
		['renew', bought && exp > now && exp - now < SOON],
		// A pass is stored for the Telegram account that paid, so Google never sees it.
		['telegram', plan === 'free' && provider === 'google']
	];
	return steps.flatMap(([id, applies]) => (applies ? [id] : []));
}

/** How much of a 30-day pass is left, 0 to 1. Gifts can make it longer; then it is full. */
export function passShare(exp: number, now = Date.now()): number {
	return Math.min(1, Math.max(0, (exp - now) / (30 * 86_400_000)));
}

/** "in 3 days", "in 5 hours": when a pass ends. Counts a started day, like the ring beside it. */
export function endsIn(exp: number, locale: string, now = Date.now()): string {
	const hours = Math.max(1, Math.ceil((exp - now) / 3_600_000));
	const words = new Intl.RelativeTimeFormat(locale);
	return hours < 48 ? words.format(hours, 'hour') : words.format(Math.ceil(hours / 24), 'day');
}
