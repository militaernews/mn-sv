import type { PageServerLoad } from './$types';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import {
	channelHistory,
	engagementRanking,
	overview,
	overviewKey
} from '#lib/server/newsmix/newsmixApi.js';
import { RANGE_DAYS, rangeFrom, rangesFor } from '#lib/ranges.js';
import { historyRangeFrom, type HistoryRange } from '#lib/newsmix/history.js';

/** The engagement ranking, or an empty one when it cannot be read. */
async function ranking() {
	try {
		return await cached('newsmix:engagement', { ttlMs: 600_000, swr: true }, engagementRanking);
	} catch (error) {
		logError('newsmix stats page: engagement', error);
		return { days: 30, channels: [] };
	}
}

/** Posts over the collected history in one window; the chart is optional. */
function history(range: HistoryRange) {
	return cached(`newsmix:history:${range}`, { ttlMs: 600_000, swr: true }, () =>
		channelHistory(undefined, range)
	).catch((error) => {
		logError('newsmix stats page: history', error);
		return null;
	});
}

/** Aggregates only, so one cached copy per range serves every viewer. */
export const load: PageServerLoad = async ({ url, locals }) => {
	const plan = locals.viewer.pass?.plan ?? null;
	const range = rangeFrom(url.searchParams.get('range'), plan);
	const days = RANGE_DAYS[range];
	const historyWindow = historyRangeFrom(url.searchParams.get('history'));
	// Not awaited: SvelteKit streams them, so the page shows before the slow queries finish.
	const engagement = ranking();
	const months = history(historyWindow);
	try {
		const figures = await cached(overviewKey(days), { ttlMs: 600_000, swr: true }, () =>
			overview(days)
		);
		return {
			overview: figures,
			engagement,
			history: months,
			historyRange: historyWindow,
			range,
			options: rangesFor(plan),
			loadError: false
		};
	} catch (error) {
		logError('newsmix stats page: overview', error);
		return {
			overview: null,
			engagement,
			history: months,
			historyRange: historyWindow,
			range,
			options: rangesFor(plan),
			loadError: true
		};
	}
};
