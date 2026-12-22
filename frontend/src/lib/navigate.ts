import { goto } from '$app/navigation';
import { page } from '$app/state';

/** Client-side navigation for internal paths; a normal page load for external URLs. */
export function openHref(href: string) {
	if (href.startsWith('/')) return goto(href);
	window.location.href = href;
}

/**
 * Keeps the filters of a page in its address, so a view can be shared and survives a
 * reload. Values equal to the standard are left out. Focus and scroll stay where they are.
 *
 * Returns the clean-up, so it fits into an effect:
 * `$effect(() => keepInUrl({ q: [q.trim(), ''], sort: [sort, 'featured'] }))`
 *
 * `hash` replaces the part behind the `#` in the same step; without it that part stays.
 */
export function keepInUrl(
	values: Record<string, [value: string, standard: string]>,
	hash?: string
): (() => void) | undefined {
	// Not `page.url`: it does not follow these updates, so going back to a standard value
	// would look like "nothing changed" and stay in the address.
	const url = new URL(window.location.href);
	for (const [key, [value, standard]] of Object.entries(values)) {
		if (value === standard) url.searchParams.delete(key);
		else url.searchParams.set(key, value);
	}
	if (hash !== undefined) url.hash = hash;
	return follow(url);
}

/** Like `keepInUrl`, for a state that belongs behind the `#`: browsers never send that part
 *  to a server, so it can hold what somebody is looking into. */
export function keepInHash(hash: string): (() => void) | undefined {
	const url = new URL(window.location.href);
	url.hash = hash;
	return follow(url);
}

function follow(url: URL): (() => void) | undefined {
	if (url.href === window.location.href) return;
	// Browsers throttle history updates, so the address follows once typing pauses.
	const timer = setTimeout(() => {
		goto(url, { state: page.state, shallow: true, replace: true }).catch(() => {
			// The router is not ready yet; the filter still applies.
		});
	}, 250);
	return () => clearTimeout(timer);
}
