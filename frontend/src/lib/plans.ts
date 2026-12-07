export type Plan = 'free' | 'pro' | 'max';

/** Telegram Stars are worth roughly €0.02, so pro is about €4 and max about €18 per 30 days. */
export const PLANS = {
	pro: { stars: 200, days: 30, features: ['planExports', 'planHistory', 'planBranding'] },
	max: {
		stars: 900,
		days: 30,
		features: ['planExports', 'planHistory', 'planBranding', 'planTeam', 'planPriority']
	}
} as const;

export type PaidPlan = keyof typeof PLANS;
