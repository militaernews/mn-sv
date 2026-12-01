import { backendFetch } from '#lib/server/core/backend.js';
import { logError } from '#lib/server/core/errorLog.js';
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
	let response: Response;
	try {
		response = await backendFetch('/mcp', {
			method: 'POST',
			headers,
			body: await request.text()
		});
	} catch (error) {
		logError('mcp proxy: POST', error);
		return unavailable();
	}
	return new Response(response.body, {
		status: response.status,
		headers: {
			'content-type': response.headers.get('content-type') ?? 'application/json',
			'www-authenticate': response.headers.get('www-authenticate') ?? 'Bearer'
		}
	});
};

export const GET: RequestHandler = async () => {
	try {
		const response = await backendFetch('/mcp');
		return new Response(response.body, { status: response.status });
	} catch (error) {
		logError('mcp proxy: GET', error);
		return unavailable();
	}
};

/** JSON-RPC style error so MCP clients show a readable message instead of a crash page. */
function unavailable() {
	return Response.json(
		{ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'MCP backend unavailable' } },
		{ status: 503, headers: { 'retry-after': '30' } }
	);
}
