/** Which pass somebody needs for what they want to do.
 *
 * The levels are the ones the server checks, so the page never promises more than a pass
 * unlocks. Pure, so the rules can be tested. */
import { PLANS, type PaidPlan, type Plan } from '../plans.js';
import { RIGHTS } from '../rights.js';

/** What people come for, each with the lowest level that has it. */
export const NEEDS = {
	newsmix: RIGHTS.apps,
	viz: RIGHTS.apps,
	geo: RIGHTS.apps,
	chart: RIGHTS.apps,
	socmed: RIGHTS.apps,
	links: RIGHTS.apps,
	watermark: RIGHTS.brand,
	history: RIGHTS.history,
	// Not rights of their own: Chart offers vector files and the MCP server hands out its
	// token from Max upwards.
	vector: 'max',
	assistant: 'max',
	compare: 'free',
	convert: 'free',
	regions: 'free'
} as const satisfies Record<string, Plan>;

export type NeedId = keyof typeof NEEDS;

export const NEED_IDS = Object.keys(NEEDS) as NeedId[];

const RANK: Record<Plan, number> = { free: 0, pro: 1, max: 2 };

/** Whether `plan` contains everything of `level`: each level includes the ones below. */
export function includes(plan: Plan, level: Plan): boolean {
	return RANK[plan] >= RANK[level];
}

export interface Wishes {
	needs: readonly NeedId[];
	/** Uses within 24 hours; `null` while nobody has answered that. */
	uses: number | null;
}

/** The level the wished number of uses asks for. The limit counts the paid tools only, so
 *  it says nothing about somebody who just needs the free pages. */
function levelForUses({ needs, uses }: Wishes, limit: number): Plan {
	const paid = !needs.length || needs.some((need) => NEEDS[need] !== 'free');
	if (uses === null || !paid) return 'free';
	return uses > limit ? 'max' : 'pro';
}

/** The lowest level that covers every wish, or `null` while there is none. */
export function fittingPlan(wishes: Wishes, limit: number): Plan | null {
	if (!wishes.needs.length && wishes.uses === null) return null;
	return [...wishes.needs.map((need): Plan => NEEDS[need]), levelForUses(wishes, limit)].reduce(
		(best, level) => (RANK[level] > RANK[best] ? level : best)
	);
}

/** What `plan` leaves open. */
export function missingIn(
	plan: Plan,
	wishes: Wishes,
	limit: number
): { needs: NeedId[]; uses: boolean } {
	return {
		needs: wishes.needs.filter((need) => !includes(plan, NEEDS[need])),
		uses: !includes(plan, levelForUses(wishes, limit))
	};
}

export function starsPerDay(plan: PaidPlan): number {
	return PLANS[plan].stars / PLANS[plan].days;
}

const DAY = 86_400_000;

/** Days until a pass ends, counting a started day as one. Reads seconds and milliseconds.
 *  Ten minutes are left out, so a new pass of 30 days does not read 31 on a slow clock. */
export function daysLeft(exp: number, now = Date.now()): number {
	const left = (exp < 1e11 ? exp * 1000 : exp) - now;
	return left > 0 ? Math.max(1, Math.ceil((left - 600_000) / DAY)) : 0;
}

/** Reads the wishes back from an address like `?need=viz,assistant&uses=25`. Unknown names
 *  are dropped, so an old or mistyped link still works. */
export function readWishes(params: Pick<URLSearchParams, 'get'>, most: number): Wishes {
	const asked = (params.get('need') ?? '').split(',');
	const uses = Number(params.get('uses') ?? NaN);
	return {
		needs: NEED_IDS.filter((id) => asked.includes(id)),
		uses: Number.isInteger(uses) && uses >= 1 ? Math.min(uses, most) : null
	};
}
