import { callAsViewer } from '#lib/server/litfass.js';
import type { RequestHandler } from './$types';

export const prerender = false;

/** One litfass manager action as the signed-in viewer: `{ action, ...fields }`. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	if (!body || typeof body.action !== 'string')
		return Response.json({ ok: false, error: 'invalid body' }, { status: 400 });
	return callAsViewer(locals.viewer, body);
};
