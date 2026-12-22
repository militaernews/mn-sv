/** Countries somebody keeps an eye on, and the newest report they have seen of each
 *  (browser-only, persisted). */
import { isCountryCode } from '../newsmix/regions.js';

const KEY = 'mn:countries:v1';
export const MOST_FOLLOWED = 12;

interface Kept {
	codes: string[];
	/** Unix seconds by country code. */
	seen: Record<string, number>;
}

function read(): Kept {
	try {
		const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		const codes: string[] = (Array.isArray(kept?.codes) ? kept.codes : [])
			.filter((code: unknown) => typeof code === 'string' && isCountryCode(code))
			.slice(0, MOST_FOLLOWED);
		const seen = codes.flatMap((code) =>
			typeof kept.seen?.[code] === 'number' ? [[code, kept.seen[code]]] : []
		);
		return { codes, seen: Object.fromEntries(seen) };
	} catch {
		return { codes: [], seen: {} };
	}
}

class Followed {
	codes = $state<string[]>([]);
	seen = $state<Record<string, number>>({});
	/** Whether the storage has been read; before that nothing can be said about it. */
	loaded = $state(false);

	ensureLoaded() {
		if (this.loaded || typeof window === 'undefined') return;
		this.reload();
	}

	/** Reads the entry again after the settings removed it or brought it back. */
	reload() {
		({ codes: this.codes, seen: this.seen } = read());
		this.loaded = true;
	}

	has(code: string): boolean {
		return this.codes.includes(code);
	}

	/** Follows a country or stops doing so. `at` is its newest report, which counts as seen.
	 *  Answers false when the list is full. */
	toggle(code: string, at = 0): boolean {
		this.ensureLoaded();
		if (this.has(code)) {
			this.codes = this.codes.filter((other) => other !== code);
			const { [code]: _, ...seen } = this.seen;
			this.seen = seen;
		} else {
			if (this.codes.length >= MOST_FOLLOWED) return false;
			this.codes = [...this.codes, code];
			this.seen = { ...this.seen, [code]: at };
		}
		this.#write();
		return true;
	}

	/** Notes that somebody has read a country up to this report. */
	look(code: string, at: number) {
		this.ensureLoaded();
		if (!this.has(code) || (this.seen[code] ?? 0) >= at) return;
		this.seen = { ...this.seen, [code]: at };
		this.#write();
	}

	#write() {
		try {
			localStorage.setItem(KEY, JSON.stringify({ codes: this.codes, seen: this.seen }));
		} catch {
			// Storage is full or blocked; the list lasts until the page is left.
		}
	}
}

export const followed = new Followed();
