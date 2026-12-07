import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { avatarUrls, channelIndex } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';
import { isChannelSort, sortChannels } from '#lib/newsmix/sortChannels.js';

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

	const requested = url.searchParams.get('sort') ?? '';
	const sort = isChannelSort(requested) ? requested : 'subscribers';

	// Subscribers only exist in the citation graph's signals, not in the source rows.
	const subscribers = new Map<number, number>();
	for (const signal of index.graph.signals ?? []) {
		if (signal.subscribers != null) subscribers.set(Number(signal.channelId), signal.subscribers);
	}
	const rows = entries.map((entry) => ({
		...entry.summary,
		subscribers: subscribers.get(entry.summary.channelId) ?? null
	}));
	const sorted = sortChannels(rows, sort);

	const avatarFiles = new Map(
		entries.map((entry) => [entry.summary.channelId, entry.avatarFileId])
	);
	const urls = await avatarUrls([...avatarFiles.values()]);
	const channels = sorted.map((row) => {
		const file = avatarFiles.get(row.channelId);
		return { ...row, avatar: file ? (urls.get(file) ?? null) : null };
	});

	return {
		language,
		sort,
		total: channels.length,
		channels,
		// Every language with its channel count, to switch between lists.
		languages: index.languages
	};
};
