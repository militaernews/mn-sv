import { backendFetch } from '#lib/server/core/backend.js';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Public short link: proxy the data API's redirect so the public URL stays
 * on the site domain instead of exposing the backend host. */
export const GET: RequestHandler = async ({ params, url }) => {
	if (!/^\d+$/.test(params.id)) throw error(400, 'Invalid short link');
	const response = await backendFetch(`/s/${params.id}`, {
		query: url.searchParams.has('ip') ? { ip: url.searchParams.get('ip') } : undefined,
		redirect: 'manual'
	});
	if (!response.ok && response.status !== 302 && response.status !== 307) {
		throw error(response.status === 404 ? 404 : 502, 'Short link unavailable');
	}
	return response;
};
