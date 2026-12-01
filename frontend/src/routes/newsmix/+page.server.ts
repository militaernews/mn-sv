import type { Actions, PageServerLoad } from './$types';
import { parseQuery } from '#lib/newsmix/query.js';
import { channelIndex, queryChannels } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

/** The channel index: only the first page of matches and the filter facets go
 * to the browser; further pages come from `/newsmix/api/channels`. */
export const load: PageServerLoad = async ({ url }) => {
	const query = parseQuery(url.searchParams);
	try {
		const [page, index] = await Promise.all([queryChannels(query), channelIndex()]);
		return {
			query,
			page,
			regions: index.regions,
			languages: index.languages,
			channelCount: index.entries.length,
			loadError: false
		};
	} catch (err) {
		// A data-API outage should not turn the whole app into an error page.
		logError('Newsmix channel index', err);
		return {
			query,
			page: { items: [], total: 0, offset: 0, next: null },
			regions: [],
			languages: [],
			channelCount: 0,
			loadError: true
		};
	}
};

export const actions: Actions = {
	/** Kept for old bookmarks and scripts that posted the search form. */
	search: async ({ request }) => {
		const data = await request.formData();
		const params = new URLSearchParams();
		for (const key of ['q', 'name', 'region', 'bias', 'lang', 'sort']) {
			const value = data.get(key)?.toString();
			if (value) params.set(key, value);
		}
		try {
			const page = await queryChannels(parseQuery(params));
			return { success: true, page };
		} catch (err) {
			logError('Newsmix search', err);
			return { success: false, page: null };
		}
	}
};
