import { json } from '@sveltejs/kit';
import { requireSignedIn } from '#lib/server/auth/viewer.js';
import { AiError, geolocate } from '#lib/server/ai/service.js';

export const prerender = false;

/** Analyze one footage frame with the viewer's own AI provider key. */
export async function POST({ request, locals }) {
	const viewer = requireSignedIn(locals);
	const body = await request.json().catch(() => ({}));
	try {
		const result = await geolocate(viewer.id!, body ?? {});
		return json(result);
	} catch (err) {
		if (err instanceof AiError) {
			return json({ error: err.code, message: err.message }, { status: err.status });
		}
		throw err;
	}
}
