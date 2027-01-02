/** Roles, named rights and the request viewer.
 *
 * Pure and browser-safe: the server derives every permission from here, and the
 * client store (`viewer.svelte.ts`) uses the same names. A role says who someone
 * is; a right says what they may do. Code checks rights, never role names. */

/** Access levels, highest first. */
export type Role = 'admin' | 'editor' | 'max' | 'pro' | 'free';

export const ROLES: readonly Role[] = ['admin', 'editor', 'max', 'pro', 'free'];

const RANK: Record<Role, number> = { free: 0, pro: 1, max: 2, editor: 3, admin: 4 };

export function isRole(value: unknown): value is Role {
	return typeof value === 'string' && Object.hasOwn(RANK, value);
}

/** True when `role` is at least as high as `minimum` in the hierarchy. */
export function hasRole(role: Role | string | null | undefined, minimum: Role): boolean {
	return isRole(role) && RANK[role] >= RANK[minimum];
}

/** Every named capability and the lowest role that holds it. */
export const RIGHTS = {
	/** Open the paid apps: geo, viz, chart, newsmix, socmed and fwd. */
	apps: 'pro',
	/** No daily usage quota. */
	unlimited: 'max',
	/** Custom watermarks and the brand tools. */
	brand: 'max',
	/** The viz origin and repost timeline. */
	history: 'max',
	/** Newsmix moderation and internal channel data. */
	moderate: 'admin',
	/** Admin area: telemetry, users, roles, invites and gifts. Editors deliberately lack it. */
	admin: 'admin'
} as const satisfies Record<string, Role>;

export type Right = keyof typeof RIGHTS;

export const RIGHT_NAMES = Object.keys(RIGHTS) as Right[];

/** The rights a role holds. Unknown or missing roles hold none. */
export function rightsFor(role: Role | string | null | undefined): ReadonlySet<Right> {
	return new Set(RIGHT_NAMES.filter((right) => hasRole(role, RIGHTS[right])));
}

/** Who is making a request, resolved once per request by the server hook. */
export interface Viewer {
	signedIn: boolean;
	/** Stable account id: the lower-cased email for Google, otherwise the provider's id. */
	id: string | null;
	/** Provider-specific subject (Google sub or Telegram user id). */
	sub: string | null;
	provider: 'google' | 'telegram' | null;
	name: string | null;
	email: string | null;
	/** Telegram @username, when known. */
	username?: string | null;
	/** Avatar URL from the login provider, when one was set. */
	picture?: string | null;
	/** Numeric id for usage, referrals and telemetry; 0 when unknown. */
	uid: number;
	role: Role;
	rights: ReadonlySet<Right>;
	/** The signed pass behind `role`, if any. */
	pass: { uid: number; plan: Role; exp: number } | null;
	/** When the session ends (ms since epoch), if signed in. */
	sessionExpires: number | null;
}

export const ANONYMOUS: Viewer = Object.freeze({
	signedIn: false,
	id: null,
	sub: null,
	provider: null,
	name: null,
	email: null,
	username: null,
	picture: null,
	uid: 0,
	role: 'free',
	rights: rightsFor('free'),
	pass: null,
	sessionExpires: null
});

export function can(viewer: Pick<Viewer, 'rights'> | null | undefined, right: Right): boolean {
	return Boolean(viewer?.rights.has(right));
}
