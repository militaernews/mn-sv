import { mapSection, usageRange } from '#lib/admin/section.js';
import { section } from '#lib/server/admin/console.js';
import { readUsagePeriod } from '#lib/server/admin/usage.js';
import { userIdentity, userLabel } from '#lib/server/admin/users.js';
import { listAdminUsers } from '#lib/server/data/dataApi.js';

/** The most people one answer holds, the latest visitors first. */
const LIMIT = 200;

export const load = async ({ parent, url }) => {
	await parent();
	const days = usageRange(url.searchParams.get('days'));
	const [usage, users] = await Promise.all([
		section(() => readUsagePeriod(days)),
		// Only for the names: without them the numbers stay.
		section(() => listAdminUsers('', LIMIT))
	]);
	const known = new Map(
		users.ok ? users.data.map(({ uid, login }) => [uid, userLabel(uid, userIdentity(login))]) : []
	);
	return {
		days,
		checkedAt: Date.now(),
		usage: mapSection(usage, (period) => ({
			...period,
			people: Object.fromEntries(
				[...period.byUid, ...period.recent].flatMap(({ uid }) => {
					const name = known.get(uid);
					return name ? [[uid, name]] : [];
				})
			) as Record<string, string>
		}))
	};
};
