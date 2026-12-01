import { backendFetch } from '#lib/server/core/backend.js';
import type { RequestHandler } from './$types';

/** MCP Streamable HTTP endpoint, proxied through the site so clients only
 * ever see militaernews.vercel.app. The caller's signed pass and Telegram
 * init-data are forwarded unchanged; without one the backend returns 401. */
export const POST: RequestHandler = async ({ request }) => {
	const headers = new Headers();
	for (const name of ['authorization', 'x-telegram-init-data', 'content-type']) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	const response = await backendFetch('/mcp', {
		method: 'POST',
		headers,
		body: await request.text()
	});
	return new Response(response.body, {
		status: response.status,
		headers: {
			'content-type': response.headers.get('content-type') ?? 'application/json',
			'www-authenticate': response.headers.get('www-authenticate') ?? 'Bearer'
		}
	});
};

export const GET: RequestHandler = async () => {
	const response = await backendFetch('/mcp');
	return new Response(response.body, { status: response.status });
};
