/** Recently opened doc slugs (browser-only, persisted). */
const KEY = 'mn:recent-docs:v1';
const MAX = 5;

function read(): string[] {
	if (typeof window === 'undefined') return [];
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return [];
		const v = JSON.parse(raw);
		return Array.isArray(v)
			? v.filter((x): x is string => typeof x === 'string').slice(0, MAX)
			: [];
	} catch {
		return [];
	}
}

function write(ids: string[]) {
	if (typeof window === 'undefined') return;
	try {
		localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX)));
	} catch {}
}

class RecentDocsStore {
	ids = $state<string[]>([]);
	#loaded = false;

	ensureLoaded() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		this.ids = read();
	}

	/** Reads the entry again after the settings removed it or brought it back. */
	reload() {
		this.#loaded = false;
		this.ensureLoaded();
	}

	add(slug: string) {
		if (typeof window === 'undefined') return;
		const current = read();
		const next = [slug, ...current.filter((x) => x !== slug)].slice(0, MAX);
		const same = current.length === next.length && current.every((v, i) => v === next[i]);
		this.#loaded = true;
		if (!same) {
			this.ids = next;
			write(next);
		} else if (this.ids.length === 0) {
			this.ids = current;
		}
	}

	clear() {
		this.ids = [];
		this.#loaded = true;
		write(this.ids);
	}
}

export const recentDocs = new RecentDocsStore();
