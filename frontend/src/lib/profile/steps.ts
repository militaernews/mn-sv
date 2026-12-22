/** What is worth doing next, from what the account has right now. Pure rules; the words are in
 *  `NextStep.svelte`. */

export interface AccountState {
	plan: string;
	provider: 'telegram' | 'google';
	/** End of the pass in milliseconds, 0 without one. */
	exp: number;
	/** The daily limit, for plans that have one. */
	daily: { remaining: number } | null;
	referral: { url: string; converted: number; goal: number; eligible: boolean };
}

export type StepId = 'limit' | 'renew' | 'telegram' | 'pass' | 'invite' | 'key';

/** From here on the end of a pass is worth mentioning. */
export const SOON = 5 * 86_400_000;

/** The most urgent first. Empty when there is nothing the account needs. */
export function nextSteps(account: AccountState, now = Date.now()): StepId[] {
	const { plan, provider, exp, daily, referral } = account;
	const bought = plan === 'pro' || plan === 'max';
	const steps: [StepId, boolean][] = [
		['limit', daily?.remaining === 0],
		['renew', bought && exp > now && exp - now < SOON],
		// A pass is stored for the Telegram account that paid, so Google never sees it.
		['telegram', plan === 'free' && provider === 'google'],
		['pass', plan === 'free'],
		['invite', referral.eligible && Boolean(referral.url) && referral.converted < referral.goal]
	];
	return steps.flatMap(([id, applies]) => (applies ? [id] : []));
}

/** How much of a 30-day pass is left, 0 to 1. Gifts can make it longer; then it is full. */
export function passShare(exp: number, now = Date.now()): number {
	return Math.min(1, Math.max(0, (exp - now) / (30 * 86_400_000)));
}
