/** The last pages this browser opened, for "jump back in" (browser-only, persisted).
 *
 * Only public content pages land here: account, admin and one-time links never do. */
import { plainTitle, remember, TRAIL_MAX, worthRemembering, type TrailEntry } from './visits.js';

const KEY = 'mn:trail:v1';

function read(): TrailEntry[] {
	if (typeof window === 'undefined') return [];
	try {
		const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		if (!Array.isArray(value)) return [];
		return value
			.filter(
				(item): item is TrailEntry =>
					typeof item?.href === 'string' &&
					item.href.startsWith('/') &&
					typeof item?.title === 'string'
			)
			.map(({ href, title }) => ({ href, title }))
			.slice(0, TRAIL_MAX);
	} catch {
		return [];
	}
}

class TrailStore {
	entries = $state<TrailEntry[]>([]);
	#loaded = false;

	ensureLoaded() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		this.entries = read();
	}

	/** Reads the entry again after the settings removed it or brought it back. */
	reload() {
		this.#loaded = false;
		this.ensureLoaded();
	}

	add(href: string, title: string) {
		const name = plainTitle(title);
		if (!name || !worthRemembering(href.split(/[?#]/)[0])) return;
		this.#loaded = true;
		this.entries = remember(read(), { href, title: name });
		this.#write();
	}

	clear() {
		this.#loaded = true;
		this.entries = [];
		this.#write();
	}

	#write() {
		try {
			localStorage.setItem(KEY, JSON.stringify(this.entries));
		} catch {
			// Storage blocked: the list lives until the tab closes.
		}
	}
}

export const trail = new TrailStore();
