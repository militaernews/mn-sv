import type { PageServerLoad } from './$types';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { channelHistory, engagementRanking, overview } from '#lib/server/newsmix/newsmixApi.js';
import { RANGE_DAYS, rangeFrom, rangesFor } from '#lib/ranges.js';

/** The engagement ranking, or an empty one when it cannot be read. */
async function ranking() {
	try {
		return await cached('newsmix:engagement', { ttlMs: 600_000 }, engagementRanking);
	} catch (error) {
		logError('newsmix stats page: engagement', error);
		return { days: 30, channels: [] };
	}
}

/** Monthly posts over the whole collected history; the chart is optional. */
function history() {
	return cached('newsmix:history', { ttlMs: 600_000 }, () => channelHistory()).catch((error) => {
		logError('newsmix stats page: history', error);
		return null;
	});
}

/** Aggregates only, so one cached copy per range serves every viewer. */
export const load: PageServerLoad = async ({ url, locals }) => {
	const plan = locals.viewer.pass?.plan ?? null;
	const range = rangeFrom(url.searchParams.get('range'), plan);
	const days = RANGE_DAYS[range];
	const [engagement, months] = await Promise.all([ranking(), history()]);
	try {
		const figures = await cached(`newsmix:overview:${days}`, { ttlMs: 600_000 }, () =>
			overview(days)
		);
		return {
			overview: figures,
			engagement,
			history: months,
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
			range,
			options: rangesFor(plan),
			loadError: true
		};
	}
};
