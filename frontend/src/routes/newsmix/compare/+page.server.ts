import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { channelIndex } from '#lib/server/newsmix/channels.js';
import { logError } from '#lib/server/core/errorLog.js';
import { rankOf } from '#lib/newsmix/compare.js';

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
	// Every channel's figures, so each value can be placed among all of them.
	const peers = {
		subscribers: summaries.map((row) => subscribers.get(row.channelId) ?? null),
		posts: summaries.map((row) => row.posts),
		cited: summaries.map((row) => row.cited)
	};
	const pick = (param: string | null) => {
		const id = Number(param);
		const summary = summaries.find((row) => row.channelId === id);
		if (!summary) return null;
		const reached = subscribers.get(summary.channelId) ?? null;
		return {
			...summary,
			subscribers: reached,
			ranks: {
				subscribers: rankOf(reached, peers.subscribers),
				posts: rankOf(summary.posts, peers.posts),
				cited: rankOf(summary.cited, peers.cited)
			}
		};
	};
	const options = summaries
		.map((row) => ({
			channelId: row.channelId,
			name: row.name,
			username: row.username,
			language: row.language
		}))
		.sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));

	return {
		a: pick(url.searchParams.get('a')),
		b: pick(url.searchParams.get('b')),
		options
	};
};
