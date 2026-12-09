import { backendFetch } from '#lib/server/core/backend.js';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

function clientAddress(get: () => string): string | undefined {
	try {
		return get();
	} catch {
		return undefined;
	}
}

/** Public short link: proxy the data API's redirect so the public URL stays
 * on the site domain instead of exposing the backend host. */
export const GET: RequestHandler = async ({ params, getClientAddress }) => {
	if (!/^\d+$/.test(params.id)) throw error(400, 'Invalid short link');
	const response = await backendFetch(`/s/${params.id}`, {
		// The visitor's address as the platform saw it; a query parameter could be forged.
		query: { ip: clientAddress(getClientAddress) },
		redirect: 'manual'
	});
	const redirected = response.status >= 300 && response.status < 400;
	if (!response.ok && !redirected) {
		throw error(response.status === 404 ? 404 : 502, 'Short link unavailable');
	}
	return response;
};
