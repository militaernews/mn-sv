import type { PageServerLoad } from './$types';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import {
	channelHistory,
	engagementRanking,
	overview,
	overviewKey
} from '#lib/server/newsmix/newsmixApi.js';
import { RANGE_DAYS, rangeFrom, rangesFor, type Range } from '#lib/ranges.js';
import { historyRangeFrom, type HistoryRange } from '#lib/newsmix/history.js';
import { DAY, periodBefore, type Before } from '#lib/newsmix/stats/figures.js';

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

const figures = (days: number) =>
	cached(overviewKey(days), { ttlMs: 600_000, swr: true }, () => overview(days));

/** The next longer window: it holds the time before the chosen one as well, and it is one the
 *  page asks for anyway, so the comparison shares its cached copy. */
const LONGER: Partial<Record<Range, Range>> = {
	'7d': '30d',
	'30d': '90d',
	'90d': '1y',
	'1y': 'all'
};

/** What the time before the window was like. Only the sums leave the server: a viewer may not be
 *  allowed to pick that window. */
async function before(range: Range): Promise<Before | null> {
	const longer = LONGER[range];
	if (!longer) return null;
	try {
		const { daily } = await figures(RANGE_DAYS[longer]);
		return periodBefore(
			daily.map(({ day, posts, forwards }) => ({ at: day, posts, forwards })),
			Math.floor(Date.now() / 1000 / DAY) * DAY,
			RANGE_DAYS[range]
		);
	} catch (error) {
		logError('newsmix stats page: period before', error);
		return null;
	}
}

/** Aggregates only, so one cached copy per range serves every viewer. */
export const load: PageServerLoad = async ({ url, locals }) => {
	const plan = locals.viewer.pass?.plan ?? null;
	const range = rangeFrom(url.searchParams.get('range'), plan);
	const historyWindow = historyRangeFrom(url.searchParams.get('history'));
	const rest = {
		// Not awaited: SvelteKit streams them, so the page shows before the slow queries finish.
		engagement: ranking(),
		history: history(historyWindow),
		before: before(range),
		historyRange: historyWindow,
		range,
		options: rangesFor(plan),
		/** End of the window; the server and the browser count from the same moment. */
		now: Math.floor(Date.now() / 1000)
	};
	try {
		return { ...rest, overview: await figures(RANGE_DAYS[range]), loadError: false };
	} catch (error) {
		logError('newsmix stats page: overview', error);
		return { ...rest, overview: null, loadError: true };
	}
};
