/** Recently opened doc slugs (browser-only, persisted). */
const KEY = 'mn:recent-docs:v1';
const MAX = 5;

function read(): string[] {
	if (typeof window === 'undefined') return [];
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return [];
		const v = JSON.parse(raw);
		return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, MAX) : [];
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

	add(slug: string) {
		this.ensureLoaded();
		this.ids = [slug, ...this.ids.filter((x) => x !== slug)].slice(0, MAX);
		write(this.ids);
	}
}

export const recentDocs = new RecentDocsStore();
