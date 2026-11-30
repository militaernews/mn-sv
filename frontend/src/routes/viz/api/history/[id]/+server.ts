import { error, json } from '@sveltejs/kit';
import { readAccess } from '#lib/server/access.js';
import { hasRole } from '#lib/server/roles.js';
import { backendFetch } from '#lib/server/backend.js';
import type { RequestHandler } from './$types';

/** Origin + repost timeline: Max, editors and admins only. */
export const GET: RequestHandler = async ({ params, cookies }) => {
	const access = readAccess(cookies);
	if (!hasRole(access?.plan, 'max')) {
		throw error(403, 'Max plan or higher access required');
	}
	if (!/^\d+$/.test(params.id)) throw error(400, 'Invalid media id');
	const response = await backendFetch(`/api/history/${params.id}`);
	if (!response.ok) throw error(502, 'History unavailable');
	return json(await response.json());
};
