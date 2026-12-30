/** Merge a gift or reward window into a running paid pass.
 *
 * Days add to the time that is left, and a lower plan never downgrades a
 * higher one: a Pro gift during Max keeps Max and only extends its end. */
import type { PaidPlan } from './plans.js';

export const PASS_DAY = 86_400_000;

export interface PassWindow {
	plan: PaidPlan;
	exp: number;
}

export function mergePass(
	current: { plan: string; exp: number } | null,
	plan: PaidPlan,
	days: number,
	now = Date.now()
): PassWindow {
	const active =
		current && (current.plan === 'pro' || current.plan === 'max') && current.exp > now
			? { plan: current.plan as PaidPlan, exp: current.exp }
			: null;
	const mergedPlan: PaidPlan =
		active && (active.plan === 'max' || plan === 'pro') ? active.plan : plan;
	const from = active ? Math.max(now, active.exp) : now;
	return { plan: mergedPlan, exp: from + Math.max(0, days) * PASS_DAY };
}
