import { error, json } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import { backendFetch } from '#lib/server/core/backend.js';
import { channelDirectory, withChannel } from '#lib/server/viz/channelNames.js';
import type { Sighting } from '#lib/viz/history';
import type { RequestHandler } from './$types';

/** Origin + repost timeline: Max, editors and admins only. */
export const GET: RequestHandler = async ({ params, locals }) => {
	requireRight(locals, 'history');
	if (!/^\d+$/.test(params.id)) throw error(400, 'Invalid media id');
	const response = await backendFetch(`/api/history/${params.id}`);
	if (!response.ok) throw error(502, 'History unavailable');
	const sightings = (await response.json()) as Sighting[];
	const directory = await channelDirectory(sightings.map((sighting) => sighting.channel_id));
	return json(sightings.map((sighting) => withChannel(sighting, directory)));
};
