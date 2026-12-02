/** Receives errors thrown in the browser (see hooks.client.ts) and logs them like
 * server faults, so a crash after hydration shows up in the platform logs. */
import type { RequestHandler } from './$types';
import { logError } from '#lib/server/core/errorLog.js';

const MAX_BODY = 16_000;
const REQUEST_ID = /^[a-z0-9]{6,16}$/;

const text = (value: unknown, max: number): string | undefined =>
	typeof value === 'string' && value ? value.slice(0, max) : undefined;

export const POST: RequestHandler = async ({ request, locals }) => {
	const raw = await request.text().catch(() => '');
	if (!raw || raw.length > MAX_BODY) return new Response(null, { status: 204 });

	let body: Record<string, unknown>;
	try {
		body = JSON.parse(raw);
	} catch {
		return new Response(null, { status: 204 });
	}
	if (!body || typeof body !== 'object') return new Response(null, { status: 204 });

	const error = new Error(text(body.message, 1_000) ?? 'unknown client error');
	error.name = text(body.name, 80) ?? 'Error';
	const stack = text(body.stack, 4_000);
	if (stack)
		error.stack = stack.includes('\n') ? stack : `${error.name}: ${error.message}\n${stack}`;

	const supplied = text(body.requestId, 16);
	const viewer = locals.viewer;
	logError('client error', error, {
		requestId: supplied && REQUEST_ID.test(supplied) ? supplied : locals.requestId,
		status: typeof body.status === 'number' ? body.status : undefined,
		detail: {
			kind: text(body.kind, 40),
			path: text(body.path, 300),
			route: text(body.route, 200),
			signedIn: Boolean(viewer?.signedIn),
			plan: viewer?.role ?? 'free',
			userAgent: (request.headers.get('user-agent') ?? '').slice(0, 120),
			stack: stack?.split('\n').slice(0, 12)
		}
	});
	return new Response(null, { status: 204 });
};
