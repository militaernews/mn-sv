import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { channelIndex } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';

/** Picks two channels to put side by side; every channel is offered in the selectors. */
export const load: PageServerLoad = async ({ url }) => {
	let index;
	try {
		index = await channelIndex();
	} catch (err) {
		logError('newsmix compare page', err);
		error(503, 'Channels are unavailable right now');
	}

	// Subscribers only exist in the citation graph's signals, not in the source rows.
	const subscribers = new Map<number, number>();
	for (const signal of index.graph.signals ?? []) {
		if (signal.subscribers != null) subscribers.set(Number(signal.channelId), signal.subscribers);
	}
	const summaries = index.entries.map((entry) => entry.summary);
	const pick = (param: string | null) => {
		const id = Number(param);
		const summary = summaries.find((row) => row.channelId === id);
		return summary ? { ...summary, subscribers: subscribers.get(summary.channelId) ?? null } : null;
	};
	const options = summaries
		.map((row) => ({ channelId: row.channelId, name: row.name, username: row.username }))
		.sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));

	return {
		a: pick(url.searchParams.get('a')),
		b: pick(url.searchParams.get('b')),
		options
	};
};
