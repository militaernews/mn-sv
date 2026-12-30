/** Subscription metrics derived from Telegram Stars payments and MCP usage. */
import { PLANS, type PaidPlan } from '#lib/plans.js';
import { backendConfigured, backendJson } from '../core/backend.js';

export interface Payment {
	payload: string;
	date: number;
}

export interface SubscriptionStats {
	active: number;
	pro: number;
	max: number;
	stars: number;
	renewals: number;
	expiring7d: number;
	new7d: number;
	mcpCalls: number;
	mcpExports: number;
	payments: number;
}

const DAY = 86_400_000;

/** `mn:max:123` → plan and user id; unknown payloads are ignored. */
export function parsePaymentPayload(payload: string): { plan: PaidPlan; uid: number } | null {
	const parts = payload.split(':');
	if (parts.length !== 3 || parts[0] !== 'mn') return null;
	const plan = parts[1] as PaidPlan;
	if (!(plan in PLANS) || !/^\d+$/.test(parts[2])) return null;
	return { plan, uid: Number(parts[2]) };
}

export function subscriptionStats(payments: Payment[], now = Date.now()): SubscriptionStats {
	const users = new Map<number, { plan: PaidPlan; exp: number; count: number; last: number }>();
	let stars = 0;
	let new7d = 0;

	for (const payment of payments) {
		const parsed = parsePaymentPayload(payment.payload);
		if (!parsed) continue;
		stars += PLANS[parsed.plan].stars;
		if (payment.date >= now - 7 * DAY) new7d++;
		const current = users.get(parsed.uid);
		const exp = payment.date + PLANS[parsed.plan].days * DAY;
		if (!current || exp > current.exp) {
			users.set(parsed.uid, {
				plan: parsed.plan,
				exp,
				count: (current?.count ?? 0) + 1,
				last: payment.date
			});
		} else {
			current.count++;
			current.last = Math.max(current.last, payment.date);
		}
	}

	let active = 0;
	let pro = 0;
	let max = 0;
	let renewals = 0;
	let expiring7d = 0;
	for (const user of users.values()) {
		if (user.count > 1) renewals++;
		if (user.exp <= now) continue;
		active++;
		if (user.plan === 'max') max++;
		else pro++;
		if (user.exp - now <= 7 * DAY) expiring7d++;
	}

	return {
		active,
		pro,
		max,
		stars,
		renewals,
		expiring7d,
		new7d,
		mcpCalls: 0,
		mcpExports: 0,
		payments: payments.filter((payment) => parsePaymentPayload(payment.payload)).length
	};
}

/** Stars purchases stored by the data API when the bot handled the payment.
 * Empty without a backend or when it does not answer. */
export async function fetchRecentPayments(): Promise<Payment[]> {
	if (!backendConfigured()) return [];
	try {
		const data = (await backendJson('/payments', {
			signal: AbortSignal.timeout(3_000)
		})) as { payments?: Payment[] };
		return Array.isArray(data.payments) ? data.payments : [];
	} catch {
		return [];
	}
}
