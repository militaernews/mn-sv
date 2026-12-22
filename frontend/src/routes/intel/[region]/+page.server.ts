import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import {
	countryPosts,
	overview,
	overviewKey,
	regionSourcesOf,
	talkingPoints
} from '#lib/server/newsmix/newsmixApi.js';
import { allSources } from '#lib/server/newsmix/channels.js';
import { cached } from '#lib/server/core/cache.js';
import { logError } from '#lib/server/core/errorLog.js';
import { isCountryCode } from '#lib/newsmix/regions.js';
import { nearby, surroundings } from '#lib/intel/lands.js';

// The country pages are open-ended (one per region), so they render on demand.
export const prerender = false;

/** One country: its brief, power figures, talking points and the channels filed under it. */
export const load: PageServerLoad = async ({ params }) => {
	const region = params.region.toUpperCase();
	// Every country on earth has a page, with or without collected channels.
	if (!isCountryCode(region)) error(404, 'Country not found');
	const [figures, sources, points, posts] = await Promise.all([
		// The same aggregate as the Intel index, so both pages share one answer.
		cached(overviewKey(), { ttlMs: 600_000, swr: true }, overview).catch((cause) => {
			logError('intel country page: overview', cause, { detail: { region } });
			return null;
		}),
		// Derived from the cached source list: no extra upstream call per view.
		allSources()
			.then((rows) => regionSourcesOf(rows, region))
			.catch((cause) => {
				logError('intel country page: sources', cause, { detail: { region } });
				return [];
			}),
		cached(`intel:talking-points:${region}`, { ttlMs: 300_000, swr: true }, () =>
			talkingPoints(region)
		).catch((cause) => {
			logError('intel country page: talking points', cause, { detail: { region } });
			return null;
		}),
		// The text scan behind it is not cheap, so one answer serves five minutes.
		cached(`intel:country-posts:${region}`, { ttlMs: 300_000, swr: true }, () =>
			countryPosts(region).catch((cause) => {
				logError('intel country page: country posts', cause, { detail: { region } });
				return [];
			})
		)
	]);
	const row = figures?.regions.find((entry) => entry.region === region) ?? null;
	return {
		region,
		row,
		sources,
		points,
		posts,
		nearby: nearby(region),
		// Cut out here: the outlines of the whole world weigh far more than this page.
		place: surroundings(region, 0.62)
	};
};
