/** Talks to the litfass feed server (adverts, placements and their statistics).
 *
 * Two paths lead there:
 * - `forward` passes public requests through unchanged (feeds, media, events, Mini App calls),
 *   so feed URLs that point at this site keep working.
 * - `callAsViewer` is the manager on this site: it vouches for the signed-in user server to
 *   server with `LITFASS_SITE_TOKEN` and their litfass id (see `litfassUid`). The browser
 *   never sees the token.
 */
import { createHash } from 'node:crypto';
import type { Viewer } from '#lib/rights.js';

const TIMEOUT_MS = 25_000;
/** Request headers a public call may carry; everything else (cookies, x-litfass-*) is dropped. */
const PUBLIC_HEADERS = ['accept', 'content-type', 'user-agent', 'x-telegram-init-data'];
/** Response headers passed back to the caller. */
const RESPONSE_HEADERS = [
	'content-type',
	'cache-control',
	'access-control-allow-origin',
	'access-control-allow-methods',
	'access-control-allow-headers'
];
const SAFE_PATH = /^v1\/[a-z0-9/_-]*$/i;

export interface LitfassEnv {
	origin: string;
	siteToken: string;
}

export function litfassEnv(): LitfassEnv {
	return {
		origin: (process.env.LITFASS_API_ORIGIN ?? '').trim().replace(/\/+$/, ''),
		siteToken: (process.env.LITFASS_SITE_TOKEN ?? '').trim()
	};
}

/** The viewer's Telegram user id, when they signed in with Telegram; null otherwise. */
export function telegramUid(viewer: Viewer | null | undefined): number | null {
	if (!viewer?.signedIn || viewer.provider !== 'telegram') return null;
	const uid = Number(viewer.sub);
	return Number.isSafeInteger(uid) && uid > 0 ? uid : null;
}

/** The viewer's id on the litfass server: the Telegram user id for Telegram sign-ins, and
 * for any other account (Google) a stable negative id derived from its provider subject.
 * Telegram ids are positive, so the two never collide. Null when signed out. */
export function litfassUid(viewer: Viewer | null | undefined): number | null {
	const telegram = telegramUid(viewer);
	if (telegram !== null) return telegram;
	if (!viewer?.signedIn || !viewer.provider || !viewer.sub) return null;
	const digest = createHash('sha256').update(`site:${viewer.provider}:${viewer.sub}`).digest();
	// 48 bits: well inside both Number.MAX_SAFE_INTEGER and the server's 2**53 bound.
	return -(digest.readUIntBE(0, 6) || 1);
}

function reply(status: number, error: string): Response {
	return Response.json({ ok: false, error }, { status });
}

async function send(
	url: URL,
	init: { method: string; headers: Headers; body: ArrayBuffer | string | null }
): Promise<Response> {
	try {
		const upstream = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
		const headers = new Headers();
		for (const name of RESPONSE_HEADERS) {
			const value = upstream.headers.get(name);
			if (value) headers.set(name, value);
		}
		return new Response(upstream.body, { status: upstream.status, headers });
	} catch {
		return reply(502, 'litfass_unreachable');
	}
}

/** Pass a public request (`v1/...`) through to the feed server. */
export async function forward(
	request: Request,
	path: string,
	env: LitfassEnv = litfassEnv()
): Promise<Response> {
	if (!env.origin) return reply(503, 'api_not_configured');
	if (!SAFE_PATH.test(path)) return reply(404, 'not_found');
	const incoming = new URL(request.url);
	const target = new URL(`${env.origin}/litfass/${path}`);
	incoming.searchParams.forEach((value, key) => target.searchParams.append(key, value));
	const headers = new Headers();
	for (const name of PUBLIC_HEADERS) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	const body =
		request.method === 'GET' || request.method === 'HEAD' ? null : await request.arrayBuffer();
	return send(target, { method: request.method, headers, body });
}

/** Run one manager action (`me`, `list_ads`, `create_ad`, …) as the signed-in viewer. */
export async function callAsViewer(
	viewer: Viewer,
	payload: Record<string, unknown>,
	env: LitfassEnv = litfassEnv()
): Promise<Response> {
	if (!viewer.signedIn) return reply(401, 'unauthorized');
	const uid = litfassUid(viewer);
	if (uid === null) return reply(401, 'unauthorized');
	if (!env.origin || !env.siteToken) return reply(503, 'api_not_configured');
	const headers = new Headers({
		'content-type': 'application/json',
		'x-litfass-site-token': env.siteToken,
		'x-litfass-uid': String(uid)
	});
	if (viewer.username) headers.set('x-litfass-username', viewer.username);
	if (viewer.name) headers.set('x-litfass-name', encodeURIComponent(viewer.name).slice(0, 180));
	return send(new URL(`${env.origin}/litfass/v1/admin/ui`), {
		method: 'POST',
		headers,
		body: JSON.stringify(payload)
	});
}
