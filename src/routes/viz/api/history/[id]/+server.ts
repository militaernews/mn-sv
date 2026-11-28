import { error, json } from '@sveltejs/kit';
import { readAccess } from '#lib/server/access.js';
import { backendFetch } from '#viz/server/backend';
import type { RequestHandler } from './$types';

/** Origin + repost timeline: Max subscribers and admins only. */
export const GET: RequestHandler = async ({ params, cookies }) => {
	const access = readAccess(cookies);
	if (!access || (access.plan !== 'max' && access.plan !== 'admin')) {
		throw error(403, 'Max plan or admin access required');
	}
	if (!/^\d+$/.test(params.id)) throw error(400, 'Invalid media id');
	const response = await backendFetch(`/api/history/${params.id}`);
	if (!response.ok) throw error(502, 'History unavailable');
	return json(await response.json());
};
