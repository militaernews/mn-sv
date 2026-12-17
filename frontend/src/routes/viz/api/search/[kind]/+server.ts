import { error, json } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import { proxyToBackend } from '#lib/server/core/backend.js';
import { hitsWithUsernames, knownUsernames } from '#lib/server/viz/channelNames.js';
import type { SearchHit } from '#lib/viz/SearchHit';
import type { RequestHandler } from './$types';

// Same-origin proxy for POST /api/search/{image,text}, so the browser only
// ever talks to this SvelteKit server - it never learns viz-rs's address or its
// API key. Bodies (multipart field "file", or JSON {"q"}) pass through unchanged;
// successful results get the channel usernames viz-rs does not know.
export const POST: RequestHandler = async ({ request, params, url, getClientAddress, locals }) => {
	// The search is the paid app itself, not just its page.
	requireRight(locals, 'apps');
	if (params.kind !== 'image' && params.kind !== 'text') error(404, 'Unknown search kind');
	const contentType =
		params.kind === 'text' ? 'application/json' : (request.headers.get('Content-Type') ?? '');

	const [response, names] = await Promise.all([
		proxyToBackend(
			`/api/search/${params.kind}${url.search}`,
			{
				method: 'POST',
				headers: { 'Content-Type': contentType },
				body: await request.arrayBuffer()
			},
			getClientAddress()
		),
		knownUsernames()
	]);
	if (!response.ok || !response.headers.get('content-type')?.includes('json')) return response;

	const hits = (await response.json()) as SearchHit[];
	return json(Array.isArray(hits) ? hitsWithUsernames(hits, names) : hits, {
		headers: { 'cache-control': 'no-store' }
	});
};
