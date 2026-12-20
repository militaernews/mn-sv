/** Pinned socmed toolkit pages (browser-only, persisted). */
const KEY = 'mn-sv:socmed:pinned';

function read(): string[] {
	if (typeof window === 'undefined') return [];
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return [];
		const value = JSON.parse(raw);
		return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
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

class PinnedStore {
	ids = $state<string[]>([]);
	#loaded = false;

	ensureLoaded() {
		if (this.#loaded || typeof window === 'undefined') return;
		this.#loaded = true;
		this.ids = read();
	}

	has(id: string) {
		return this.ids.includes(id);
	}

	toggle(id: string) {
		this.ensureLoaded();
		this.ids = this.has(id) ? this.ids.filter((x) => x !== id) : [...this.ids, id];
		write(this.ids);
	}

	get count() {
		return this.ids.length;
	}
}

export const pinned = new PinnedStore();
