/** Marks the changelog as new when entries were added since the last visit (this browser only). */
import { isFresh } from './visits.js';

const KEY = 'mn:changelog-seen:v1';

class WhatsNewStore {
	fresh = $state(false);
	/** The day seen before this visit; entries after it are new. */
	since = $state<string | null>(null);

	#read(): string | null {
		try {
			return localStorage.getItem(KEY);
		} catch {
			return null;
		}
	}

	#write(day: string) {
		try {
			localStorage.setItem(KEY, day);
		} catch {
			// Storage blocked: nothing is marked as new.
		}
	}

	/** Compare with the newest entry. A first visit starts with a clean slate. */
	check(latest: string | undefined) {
		if (!latest) return;
		const seen = this.#read();
		if (!seen) this.#write(latest);
		this.since = seen;
		this.fresh = isFresh(latest, seen);
	}

	/** The changelog was opened. */
	seen(latest: string | undefined) {
		if (!latest) return;
		this.#write(latest);
		this.fresh = false;
	}
}

export const whatsNew = new WhatsNewStore();
