/** Declarative route protection: which right each path needs.
 *
 * The longest matching prefix wins, so a public exception sits next to the rule
 * it carves out of. Prefixes match whole path segments (`/viz` covers `/viz` and
 * `/viz/...`, never `/vizzy`). Paths without a rule are public. Endpoints still
 * call `requireRight` themselves; this table makes the default safe. */
import type { Right } from '#lib/rights.js';

export interface RouteRule {
	prefix: string;
	/** Required right, or `null` for a public exception. */
	right: Right | null;
}

export const ROUTE_RULES: readonly RouteRule[] = [
	// The paid apps.
	{ prefix: '/geo', right: 'apps' },
	{ prefix: '/api/geo', right: 'apps' },
	{ prefix: '/viz', right: 'apps' },
	{ prefix: '/chart', right: 'apps' },
	{ prefix: '/socmed', right: 'apps' },
	// The converters are free helpers that now live inside the SocMed tool.
	{ prefix: '/socmed/converters', right: null },
	{ prefix: '/newsmix', right: 'apps' },

	// Viz data endpoints answer the gated viz page and shared thumbnails; the
	// search itself is the paid app, and the origin timeline a paid feature of its own.
	{ prefix: '/viz/api', right: null },
	{ prefix: '/viz/api/search', right: 'apps' },
	{ prefix: '/viz/api/history', right: 'history' },

	// The OSINT workspace itself is local-first and public; only the capture
	// endpoint fetches pages on our behalf, so only it needs the apps right.
	{ prefix: '/api/osint2', right: 'apps' },

	// Newsmix keeps its avatars and public stats reachable without a pass.
	{ prefix: '/newsmix/api/avatar', right: null },
	{ prefix: '/newsmix/stats', right: null },
	{ prefix: '/newsmix/compare', right: null },

	// Administration.
	{ prefix: '/admin', right: 'admin' },
	{ prefix: '/api/admin', right: 'admin' },
	// Also accepts verified Telegram WebApp launch data; the endpoint checks both.
	{ prefix: '/api/admin/stats', right: null }
];

/** The pathname as the router sees it: percent-escapes decoded the way SvelteKit
 * does before matching a route (`%25` stays escaped). `null` when malformed. */
export function routePath(pathname: string): string | null {
	try {
		return pathname.split('%25').map(decodeURI).join('%25');
	} catch {
		return null;
	}
}

function matches(path: string, prefix: string): boolean {
	return path === prefix || path.startsWith(`${prefix}/`);
}

/** The rule that applies to `path`, or `null` when the path is public. */
export function ruleFor(path: string, rules: readonly RouteRule[] = ROUTE_RULES): RouteRule | null {
	let best: RouteRule | null = null;
	for (const rule of rules) {
		if (matches(path, rule.prefix) && (!best || rule.prefix.length > best.prefix.length)) {
			best = rule;
		}
	}
	return best?.right ? best : null;
}

/** The right needed for `path`, or `null` when it is public. */
export function requiredRight(path: string): Right | null {
	return ruleFor(path)?.right ?? null;
}

/** API paths answer with a status code instead of a redirect. */
export function isApiPath(path: string): boolean {
	return path.includes('/api/');
}

/** Whether opening `path` is a metered app page: it needs the apps right and is
 * not an API endpoint or one of the public pages inside the apps. */
export function meteredAppPath(path: string): boolean {
	return requiredRight(path) === 'apps' && !isApiPath(path);
}

export type Denial =
	| { kind: 'login'; location: string }
	| { kind: 'pricing'; location: string }
	| { kind: 'status'; status: 401 | 403; message: string };

/** What to do when a viewer lacks the right a path needs. Pure, so it is unit-tested. */
export function denialFor(path: string, right: Right, signedIn: boolean): Denial {
	const next = encodeURIComponent(path);
	if (isApiPath(path)) {
		return signedIn
			? { kind: 'status', status: 403, message: `Missing right: ${right}` }
			: { kind: 'status', status: 401, message: 'Sign in required' };
	}
	if (!signedIn) return { kind: 'login', location: `/login?next=${next}` };
	if (right === 'apps') return { kind: 'pricing', location: `/pricing?next=${next}` };
	return { kind: 'status', status: 403, message: `Missing right: ${right}` };
}
