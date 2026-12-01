import { requireRight } from '#lib/server/auth/viewer.js';
import { dataApiStatus, getHealth, getServiceStatus } from '#lib/server/data/dataApi.js';

export const prerender = false;

/** Every source is optional: a failing service degrades its panel, never the page. */
export const load = async ({ locals, setHeaders }) => {
	requireRight(locals, 'admin');
	setHeaders({ 'cache-control': 'no-store' });
	const [health, services] = await Promise.all([getHealth(), getServiceStatus()]);
	return { health, services, config: dataApiStatus(), checkedAt: Date.now() };
};
