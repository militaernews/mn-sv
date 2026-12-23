import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { channelIndex, summarise } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';
import { isChannelSort } from '#lib/newsmix/sortChannels.js';

/** Every channel in one language. The list arrives whole, so the page narrows and sorts it in
 *  the browser; the address only says how it starts. */
export const load: PageServerLoad = async ({ params, url }) => {
	const language = params.lang;
	let index;
	try {
		index = await channelIndex();
	} catch (err) {
		logError('newsmix language page', err, { detail: { language } });
		error(503, 'Channels are unavailable right now');
	}

	const entries = index.entries.filter((entry) => entry.summary.language === language);
	if (!entries.length) error(404, 'Language not found');

	const from = (key: string) => url.searchParams.get(key)?.trim() ?? '';
	const sort = from('sort');
	return {
		language,
		channels: await summarise(entries),
		// Every language with its channel count, to switch between lists.
		languages: index.languages,
		view: {
			q: from('q'),
			region: from('region'),
			kind: from('kind'),
			sort: isChannelSort(sort) ? sort : ('subscribers' as const)
		}
	};
};
