/** Recent searches per page (browser-only, persisted). */
const KEY = 'mn:recent-searches:v1';
const MAX = 5;

type All = Record<string, string[]>;

function read(): All {
	if (typeof window === 'undefined') return {};
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return {};
		const v = JSON.parse(raw);
		if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
		const out: All = {};
		for (const [page, list] of Object.entries(v)) {
			if (Array.isArray(list)) {
				out[page] = list.filter((x): x is string => typeof x === 'string').slice(0, MAX);
			}
		}
		return out;
	} catch {
		return {};
	}
}

function write(all: All) {
	if (typeof window === 'undefined') return;
	try {
		localStorage.setItem(KEY, JSON.stringify(all));
	} catch {}
}

class RecentSearchesStore {
	all = $state<All>({});
	#loaded = false;

	ensureLoaded() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		this.all = read();
	}

	/** Reads the entry again after the settings removed it or brought it back. */
	reload() {
		this.#loaded = false;
		this.ensureLoaded();
	}

	list(page: string): string[] {
		return this.all[page] ?? [];
	}

	add(page: string, term: string) {
		const value = term.trim();
		if (value.length < 2) return;
		const current = read()[page] ?? [];
		const next = [value, ...current.filter((x) => x !== value)].slice(0, MAX);
		const same = current.length === next.length && current.every((v, i) => v === next[i]);
		this.#loaded = true;
		this.all = { ...read(), [page]: next };
		if (!same) write(this.all);
	}

	remove(page: string, term: string) {
		this.all = { ...read(), [page]: this.list(page).filter((x) => x !== term) };
		write(this.all);
	}

	clear(page: string) {
		this.all = { ...read(), [page]: [] };
		write(this.all);
	}
}

export const recentSearches = new RecentSearchesStore();
