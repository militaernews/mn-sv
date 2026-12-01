import type { PageServerLoad } from './$types';
import { requireRight } from '#lib/server/auth/viewer.js';
import { getFavorites } from '#lib/server/data/dataApi.js';
import { channelIndex, summarise } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

/** The viewer's saved channels, resolved from the shared index. Personal, so
 * this page is never cached by a shared cache. */
export const load: PageServerLoad = async (event) => {
	const viewer = requireRight(event, 'apps');
	event.setHeaders({ 'cache-control': 'private, no-store' });
	try {
		const [ids, index] = await Promise.all([getFavorites(viewer.id!), channelIndex()]);
		const entries = ids
			.map((id) => index.byId.get(Number(id)))
			.filter((entry) => entry !== undefined)
			.sort((a, b) => a.summary.name.localeCompare(b.summary.name, 'de', { sensitivity: 'base' }));
		return { channels: await summarise(entries), loadError: false };
	} catch (err) {
		logError('Newsmix favourites', err);
		return { channels: [], loadError: true };
	}
};
