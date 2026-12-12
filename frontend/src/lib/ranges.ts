/** Time windows for the data views, and who may pick which. */

export const RANGES = ['24h', '7d', '30d', '90d', '1y', 'all'] as const;

export type Range = (typeof RANGES)[number];

/** Days each window covers; 0 is all time. */
export const RANGE_DAYS: Record<Range, number> = {
	'24h': 1,
	'7d': 7,
	'30d': 30,
	'90d': 90,
	'1y': 365,
	all: 0
};

/** The windows a viewer may pick: Pro is stuck to the short ones. */
export function rangesFor(plan: string | null | undefined): Range[] {
	return plan === 'pro' ? RANGES.slice(0, 3) : [...RANGES];
}

/** A window from a URL value, clamped to what the viewer may pick (30 days otherwise). */
export function rangeFrom(value: string | null, plan: string | null | undefined): Range {
	const allowed = rangesFor(plan);
	return allowed.includes(value as Range) ? (value as Range) : '30d';
}
