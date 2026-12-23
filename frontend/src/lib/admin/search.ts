/** Search and filters of a list in its address. Where the loaded rows may miss something, the
 *  server is asked for the search once typing pauses. */
import { goto } from '$app/navigation';
import { keepInUrl } from '#lib/navigate.js';

export type Filters = Record<string, [value: string, standard: string]>;

/** Reads the page for what is typed; the address then names the search. */
export function askServer(filters: Filters) {
	const url = new URL(window.location.href);
	for (const [key, [value, standard]] of Object.entries(filters)) {
		if (value === standard) url.searchParams.delete(key);
		else url.searchParams.set(key, value);
	}
	return goto(url, { replace: true, reset: false });
}

/** For an effect: `$effect(() => followSearch(filters, waiting))`. A choice from a list needs no
 *  pause, unlike typing. */
export function followSearch(
	filters: Filters,
	waiting: boolean,
	pause = 300
): (() => void) | undefined {
	if (!waiting) return keepInUrl(filters);
	const timer = setTimeout(() => {
		if (navigator.onLine) void askServer(filters);
	}, pause);
	return () => clearTimeout(timer);
}
