import { json } from '@sveltejs/kit';
import { requireRight } from '#lib/server/auth/viewer.js';
import { rateLimiter } from '#lib/server/core/rateLimit.js';
import { logError } from '#lib/server/core/errorLog.js';
import { captureUrl, CaptureError } from '#lib/server/osint2/capture.js';

export const prerender = false;

/** Captures per account in ten minutes: a page each, not a crawler. */
const captures = rateLimiter(40, 10 * 60_000);

/** Fetch one public page for the osint2 capture panel.
 *
 * The URL is untrusted, so the capture module (not this handler) decides what
 * may be reached; the handler only validates the shape of the request and
 * turns the module's codes into HTTP answers. */
export async function POST({ request, locals }) {
	const viewer = requireRight(locals, 'apps');
	const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
	const url = typeof body?.url === 'string' ? body.url.trim() : '';
	if (!url) return json({ error: 'missing-url' }, { status: 400 });

	const key = viewer.id ?? 'unknown';
	if (!captures.allowed(key)) return json({ error: 'rate-limited' }, { status: 429 });
	captures.hit(key);

	try {
		return json(await captureUrl(url));
	} catch (error) {
		if (error instanceof CaptureError) return json({ error: error.code }, { status: error.status });
		logError('osint2 capture', error);
		return json({ error: 'capture-failed' }, { status: 500 });
	}
}
