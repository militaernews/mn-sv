/** Shapes shared by the admin console's loaders and components. */

/** One independently loaded part of an admin page: either its data or why it failed. */
export type Section<T> = { ok: true; data: T } | { ok: false; error: string };

/** The same section with its data in another shape; a failure stays what it is. */
export const mapSection = <T, U>(part: Section<T>, read: (data: T) => U): Section<U> =>
	part.ok ? { ok: true, data: read(part.data) } : part;

/** Result of an admin form action, rendered as a toast-like status line. */
export interface AdminActionResult {
	ok: boolean;
	/** Paraglide message key, so both languages can show the outcome. */
	message: string;
	/** Optional value to show next to the message (a created code, a subject). */
	value?: string;
	/** Name of the action that produced it, set by the server wrapper. */
	action?: string;
}

/** Admin console sections, in navigation order. */
export const ADMIN_SECTIONS = [
	'overview',
	'usage',
	'users',
	'access',
	'gifts',
	'collectors',
	'viz',
	'health'
] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];

export const adminHref = (section: AdminSection) =>
	section === 'overview' ? '/admin' : `/admin/${section}`;

/** Allowed telemetry windows on the usage page. */
export const USAGE_RANGES = [7, 14, 30, 90] as const;

export function usageRange(value: string | null): (typeof USAGE_RANGES)[number] {
	const days = Number(value);
	return (USAGE_RANGES as readonly number[]).includes(days)
		? (days as (typeof USAGE_RANGES)[number])
		: 14;
}
