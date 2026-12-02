import { error, json } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import { backendFetch } from '#lib/server/core/backend.js';
import { knownUsernames, withUsername } from '#lib/server/viz/channelNames.js';
import type { Sighting } from '#lib/viz/history';
import type { RequestHandler } from './$types';

/** Origin + repost timeline: Max, editors and admins only. */
export const GET: RequestHandler = async ({ params, locals }) => {
	requireRight(locals, 'history');
	if (!/^\d+$/.test(params.id)) throw error(400, 'Invalid media id');
	const [response, names] = await Promise.all([
		backendFetch(`/api/history/${params.id}`),
		knownUsernames()
	]);
	if (!response.ok) throw error(502, 'History unavailable');
	const sightings = (await response.json()) as Sighting[];
	return json(sightings.map((sighting) => withUsername(sighting, names)));
};
