/** Local favorite doc slugs (browser-only, persisted). */
const KEY = 'mn:favorite-docs:v1';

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

class DocFavoritesStore {
	ids = $state<string[]>([]);
	#loaded = false;

	ensureLoaded() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		this.ids = read();
	}

	has(slug: string) {
		return this.ids.includes(slug);
	}

	toggle(slug: string) {
		this.ensureLoaded();
		this.ids = this.has(slug) ? this.ids.filter((x) => x !== slug) : [...this.ids, slug];
		write(this.ids);
	}

	clear() {
		this.ids = [];
		write(this.ids);
	}

	get count() {
		return this.ids.length;
	}
}

export const docFavorites = new DocFavoritesStore();
