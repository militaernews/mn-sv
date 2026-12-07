import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { avatarUrls, channelIndex } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

const SORTS = ['subscribers', 'cited', 'posts', 'name'] as const;
type Sort = (typeof SORTS)[number];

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
	const sort: Sort = (SORTS as readonly string[]).includes(requested)
		? (requested as Sort)
		: 'subscribers';

	// Subscribers only exist in the citation graph's signals, not in the source rows.
	const subscribers = new Map<number, number>();
	for (const signal of index.graph.signals ?? []) {
		if (signal.subscribers != null) subscribers.set(Number(signal.channelId), signal.subscribers);
	}
	const rows = entries.map((entry) => ({
		...entry.summary,
		subscribers: subscribers.get(entry.summary.channelId) ?? null
	}));
	const pick = (row: (typeof rows)[number]) =>
		sort === 'subscribers'
			? row.subscribers
			: sort === 'cited'
				? row.cited
				: sort === 'posts'
					? row.posts
					: null;
	rows.sort((a, b) => {
		if (sort === 'name') {
			return a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }) || b.cited - a.cited;
		}
		return (
			(pick(b) ?? -1) - (pick(a) ?? -1) ||
			b.cited - a.cited ||
			a.name.localeCompare(b.name, 'de', { sensitivity: 'base' })
		);
	});

	const avatarFiles = new Map(
		entries.map((entry) => [entry.summary.channelId, entry.avatarFileId])
	);
	const urls = await avatarUrls([...avatarFiles.values()]);
	const channels = rows.map((row) => {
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
