/** The telemetry of a period together with the period before it. */
import { readAdminTelemetry, type AdminTelemetry } from '../telemetry/telemetry.js';
import { fetchTelemetry } from '../data/dataApi.js';
import { periodBefore, type PeriodBefore } from '#lib/admin/usage.js';

/** The longest window the backend answers. */
const LONGEST = 90;

export interface UsagePeriod extends AdminTelemetry {
	/** Null when there is no fair comparison: the window is too long or was cut off. */
	before: PeriodBefore | null;
}

/** Throws when the period itself cannot be read; a missing comparison is no failure. */
export async function readUsagePeriod(days: number): Promise<UsagePeriod> {
	const [current, both] = await Promise.all([
		readAdminTelemetry(days, { strict: true }),
		days * 2 <= LONGEST ? fetchTelemetry(days * 2).catch(() => null) : null
	]);
	return {
		...current,
		// Older events were stored in seconds.
		recent: current.recent.map((event) => ({
			...event,
			at: event.at > 1_000_000_000_000 ? event.at : event.at * 1000
		})),
		before: both && periodBefore(current, both, days)
	};
}
