import { requireAdmin } from '#lib/server/billing/admin.js';
import { dataApiStatus, getHealth, getServiceStatus } from '#lib/server/data/dataApi.js';

export const prerender = false;

/** Every source is optional: a failing service degrades its panel, never the page. */
export const load = async ({ request, cookies, setHeaders }) => {
	requireAdmin(request, cookies);
	setHeaders({ 'cache-control': 'no-store' });
	const [health, services] = await Promise.all([getHealth(), getServiceStatus()]);
	return { health, services, config: dataApiStatus(), checkedAt: Date.now() };
};
