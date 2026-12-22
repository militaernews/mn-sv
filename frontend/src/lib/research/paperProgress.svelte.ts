/** The findings of each paper that have been read (browser-only, persisted). */
import { parseReading, type PaperReading } from './paperReading.js';

const KEY = 'mn:paper-progress:v1';

class PaperProgressStore {
	all = $state.raw<PaperReading>({});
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

	of(slug: string): readonly number[] {
		return this.all[slug] ?? [];
	}

	add(slug: string, n: number) {
		// Read again first: another tab may have added to it.
		const all = this.#read();
		const read = all[slug] ?? [];
		this.restore(read.includes(n) ? all : { ...all, [slug]: [...read, n] });
	}

	clear(slug: string) {
		const { [slug]: _, ...rest } = this.#read();
		this.restore(rest);
	}

	restore(all: PaperReading) {
		this.all = all;
		try {
			localStorage.setItem(KEY, JSON.stringify(all));
		} catch {
			// Storage blocked: the progress lives until the tab closes.
		}
	}

	#read(): PaperReading {
		this.#loaded = true;
		try {
			return parseReading(localStorage.getItem(KEY));
		} catch {
			return this.all;
		}
	}
}

export const paperProgress = new PaperProgressStore();
