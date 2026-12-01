import { section } from '#lib/server/admin/console.js';
import { recentErrors } from '#lib/server/core/errorLog.js';
import { dataApiStatus, getHealth, getServiceStatus } from '#lib/server/data/dataApi.js';

/** Every source is optional: a failing service degrades its panel, never the page. */
export const load = async ({ parent }) => {
	await parent();
	const [health, services] = await Promise.all([section(getHealth), section(getServiceStatus)]);
	return {
		health,
		services,
		config: dataApiStatus(),
		errors: recentErrors(),
		checkedAt: Date.now()
	};
};
