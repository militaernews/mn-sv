import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { overview, regionSources } from '#lib/server/newsmix/newsmixApi.js';
import { logError } from '#lib/server/core/errorLog.js';

// The country pages are open-ended (one per region), so they render on demand.
export const prerender = false;

/** One country: its brief, power figures and the channels filed under it. */
export const load: PageServerLoad = async ({ params }) => {
	const region = params.region.toUpperCase();
	if (!/^[A-Z]{2}$/.test(region)) error(404, 'Country not found');
	const [figures, sources] = await Promise.all([
		overview().catch((cause) => {
			logError('intel country page: overview', cause, { detail: { region } });
			return null;
		}),
		regionSources(region).catch((cause) => {
			logError('intel country page: sources', cause, { detail: { region } });
			return [];
		})
	]);
	const row = figures?.regions.find((entry) => entry.region === region) ?? null;
	if (!row && !sources.length) error(404, 'Country not found');
	return { region, row, sources };
};
