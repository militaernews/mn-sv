/** Local favorite tool ids (browser-only, persisted). */
const KEY = 'mn:favorites:v1';

function read(): string[] {
	if (typeof window === 'undefined') return [];
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return [];
		const v = JSON.parse(raw);
		return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
	} catch {
		return [];
	}
}

function write(ids: string[]) {
	if (typeof window === 'undefined') return;
	try {
		localStorage.setItem(KEY, JSON.stringify(ids));
	} catch {}
}

class FavoritesStore {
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

	has(id: string) {
		return this.ids.includes(id);
	}

	toggle(id: string) {
		this.ensureLoaded();
		this.ids = this.has(id) ? this.ids.filter((x) => x !== id) : [...this.ids, id];
		write(this.ids);
	}

	clear() {
		this.set([]);
	}

	/** Replaces the whole list, for example to undo a clear. */
	set(ids: string[]) {
		this.#loaded = true;
		this.ids = [...ids];
		write(this.ids);
	}

	get count() {
		return this.ids.length;
	}
}

export const favorites = new FavoritesStore();
