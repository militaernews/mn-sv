import { goto } from '$app/navigation';

/** Client-side navigation for internal paths; a normal page load for external URLs. */
export function openHref(href: string) {
	if (href.startsWith('/')) return goto(href);
	window.location.href = href;
}
