/** How far each guide has been read (browser-only, persisted). */
import { advance, parseProgress, type Progress, type Reading } from './docReading.js';

const KEY = 'mn:doc-progress:v1';

class DocProgressStore {
	all = $state.raw<Progress>({});
	#loaded = false;

	ensureLoaded() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.all = this.#read();
	}

	/** Reads the entry again after the settings removed it or brought it back. */
	reload() {
		this.#loaded = false;
		this.ensureLoaded();
	}

	#read(): Progress {
		this.#loaded = true;
		try {
			return parseProgress(localStorage.getItem(KEY));
		} catch {
			return this.all;
		}
	}

	#set(slug: string, reading: Reading) {
		// Read again first: another tab may have added to it.
		this.all = { ...this.#read(), [slug]: reading };
		try {
			localStorage.setItem(KEY, JSON.stringify(this.all));
		} catch {
			// Storage blocked: the progress lives until the tab closes.
		}
	}

	/** The reader is at `percent`, below the heading `at`. */
	advance(slug: string, percent: number, at?: string) {
		this.ensureLoaded();
		const old = this.all[slug];
		const next = advance(old, percent, at);
		if (old && old.far === next.far && old.at === next.at) return;
		this.#set(slug, next);
	}

	mark(slug: string, done: boolean) {
		this.ensureLoaded();
		// Taken back: the guide starts over, or it would count as begun for good.
		this.#set(slug, done ? { ...this.all[slug], far: 100, done } : { far: 0 });
	}

	restore(all: Progress) {
		this.all = all;
		try {
			localStorage.setItem(KEY, JSON.stringify(all));
		} catch {
			// See above.
		}
	}
}

export const docProgress = new DocProgressStore();
