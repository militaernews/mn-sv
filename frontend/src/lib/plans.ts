export type Plan = 'free' | 'pro' | 'max';

/** Telegram Stars are worth roughly €0.02, so pro is about €4 and max about €18 per 30 days.
 *  What a pass unlocks is decided in `rights.ts`; the pricing page reads it from there. */
export const PLANS = {
	pro: { stars: 200, days: 30 },
	max: { stars: 900, days: 30 }
} as const;

export type PaidPlan = keyof typeof PLANS;
