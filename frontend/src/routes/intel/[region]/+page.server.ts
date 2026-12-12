import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { overview, regionSources, talkingPoints } from '#lib/server/newsmix/newsmixApi.js';
import { logError } from '#lib/server/core/errorLog.js';

// The country pages are open-ended (one per region), so they render on demand.
export const prerender = false;

/** One country: its brief, power figures, talking points and the channels filed under it. */
export const load: PageServerLoad = async ({ params }) => {
	const region = params.region.toUpperCase();
	if (!/^[A-Z]{2}$/.test(region)) error(404, 'Country not found');
	const [figures, sources, points] = await Promise.all([
		overview().catch((cause) => {
			logError('intel country page: overview', cause, { detail: { region } });
			return null;
		}),
		regionSources(region).catch((cause) => {
			logError('intel country page: sources', cause, { detail: { region } });
			return [];
		}),
		talkingPoints(region).catch((cause) => {
			logError('intel country page: talking points', cause, { detail: { region } });
			return null;
		})
	]);
	const row = figures?.regions.find((entry) => entry.region === region) ?? null;
	if (!row && !sources.length) error(404, 'Country not found');
	return { region, row, sources, points };
};
